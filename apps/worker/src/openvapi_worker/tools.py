"""Dynamic tool-execution runtime.

Turns the agent's declarative tool definitions (AgentConfig.tools — each a
``{name, type, description, config}`` dict) into LiveKit ``FunctionTool`` objects the
voice agent can call. Four executor types are supported:

- ``http``     : arbitrary httpx request, method/url/headers/body from config, with the
                 LLM-supplied arguments interpolated into url/body string templates.
- ``webhook``  : httpx POST of the arguments (as JSON) to a fixed config url.
- ``database`` : asyncpg query against config["dsn"]. READ-ONLY — only SELECT statements
                 are allowed; anything else is rejected before it touches the DB.
- ``python``   : runs config["code"] in a *separate* subprocess with a hard timeout. The
                 LLM arguments are passed in as JSON on stdin. See the security note below.
"""
import asyncio
import json
import logging
import string
import sys
from typing import Any

from livekit.agents import RunContext, function_tool

from .providers import AgentConfig

logger = logging.getLogger("openvapi.worker.tools")

# Python sandbox: best-effort isolation only. We run untrusted code in a child process
# with a wall-clock timeout so a runaway/blocking script can't hang the worker, but this
# is NOT a security boundary — the child still shares the host filesystem and network.
# ponytail: harden with seccomp/nsjail for true isolation.
_PYTHON_TIMEOUT_SECONDS = 5


def _interpolate(template: Any, args: dict) -> Any:
    """Substitute ``{name}`` placeholders in a string (or recursively in dict/list) with args.

    Missing placeholders are left empty rather than raising, so a partial tool call degrades
    instead of blowing up the turn.
    """
    if isinstance(template, str):
        try:
            return string.Formatter().vformat(template, (), _SafeDict(args))
        except (ValueError, IndexError):
            return template
    if isinstance(template, dict):
        return {k: _interpolate(v, args) for k, v in template.items()}
    if isinstance(template, list):
        return [_interpolate(v, args) for v in template]
    return template


class _SafeDict(dict):
    def __missing__(self, key: str) -> str:  # noqa: D401
        return ""


async def _execute_http(config: dict, args: dict) -> str:
    import httpx

    method = (config.get("method") or "GET").upper()
    url = _interpolate(config.get("url", ""), args)
    headers = _interpolate(config.get("headers", {}) or {}, args)
    body = _interpolate(config.get("body"), args)

    async with httpx.AsyncClient(timeout=15.0) as client:
        kwargs: dict[str, Any] = {"headers": headers}
        if body is not None:
            if isinstance(body, (dict, list)):
                kwargs["json"] = body
            else:
                kwargs["content"] = body
        resp = await client.request(method, url, **kwargs)
        resp.raise_for_status()
        return resp.text


async def _execute_webhook(config: dict, args: dict) -> str:
    import httpx

    url = config.get("url", "")
    headers = config.get("headers", {}) or {}
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(url, json=args, headers=headers)
        resp.raise_for_status()
        return resp.text


async def _execute_database(config: dict, args: dict) -> str:
    import asyncpg

    dsn = config.get("dsn")
    query = (config.get("query") or "").strip()
    if not dsn or not query:
        return json.dumps({"error": "database tool misconfigured (missing dsn/query)"})

    # READ-ONLY guard: reject anything that isn't a single SELECT/WITH...SELECT statement.
    lowered = query.lower().lstrip()
    if not (lowered.startswith("select") or lowered.startswith("with")):
        return json.dumps({"error": "only SELECT queries are permitted"})
    if ";" in query.rstrip(";"):
        return json.dumps({"error": "multiple statements are not permitted"})

    # Positional args ($1, $2, ...) sourced from the LLM-supplied arguments in declared order.
    param_names = config.get("params", [])
    params = [args.get(name) for name in param_names]

    conn = await asyncpg.connect(dsn)
    try:
        rows = await conn.fetch(query, *params)
        return json.dumps([dict(r) for r in rows], default=str)
    finally:
        await conn.close()


async def _execute_python(config: dict, args: dict) -> str:
    code = config.get("code", "")
    if not code:
        return json.dumps({"error": "python tool has no code"})

    # Run in a child interpreter; the user code reads its arguments from stdin as JSON.
    proc = await asyncio.create_subprocess_exec(
        sys.executable,
        "-c",
        code,
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    try:
        stdout, stderr = await asyncio.wait_for(
            proc.communicate(input=json.dumps(args).encode()),
            timeout=_PYTHON_TIMEOUT_SECONDS,
        )
    except TimeoutError:
        proc.kill()
        await proc.wait()
        return json.dumps({"error": f"python tool timed out after {_PYTHON_TIMEOUT_SECONDS}s"})

    if proc.returncode != 0:
        return json.dumps(
            {"error": "python tool failed", "stderr": stderr.decode(errors="replace")}
        )
    return stdout.decode(errors="replace")


_EXECUTORS = {
    "http": _execute_http,
    "webhook": _execute_webhook,
    "database": _execute_database,
    "python": _execute_python,
}


def _make_tool(spec: dict) -> Any:  # livekit returns an opaque (Raw)FunctionTool
    name = spec.get("name")
    tool_type = spec.get("type")
    if not name or tool_type not in _EXECUTORS:
        logger.warning("Skipping invalid tool spec: %s", spec)
        return None

    description = spec.get("description") or f"{name} tool"
    config = spec.get("config", {}) or {}
    executor = _EXECUTORS[tool_type]

    # Parameter schema: from spec["parameters"] (JSON Schema object) or an empty object.
    parameters = spec.get("parameters") or {"type": "object", "properties": {}}

    async def _runner(raw_arguments: dict, context: RunContext) -> str:  # noqa: ARG001
        try:
            return await executor(config, raw_arguments or {})
        except Exception as exc:  # noqa: BLE001 - surface failures to the LLM, don't crash
            logger.exception("Tool %s failed", name)
            return json.dumps({"error": str(exc)})

    return function_tool(
        _runner,
        raw_schema={
            "name": name,
            "description": description,
            "parameters": parameters,
        },
    )


def build_tools(cfg: AgentConfig) -> list[Any]:
    """Build LiveKit FunctionTool objects from the agent's declarative tool config."""
    tools: list[Any] = []
    for spec in cfg.tools or []:
        if not isinstance(spec, dict):
            continue
        tool = _make_tool(spec)
        if tool is not None:
            tools.append(tool)
    return tools
