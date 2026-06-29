"""openvapi worker package.

Load .env into os.environ at package import — runs in EVERY process that imports the
package, including the per-job subprocess LiveKit spawns (which never executes __main__
and may run from a different cwd). We resolve .env by walking UP from this file rather
than relying on cwd, because the spawned subprocess's cwd is not the repo root — a
plain load_dotenv() there finds nothing, the agent-config DB load fails, and build_llm
silently falls back to the openai default. Does not override real env vars.
"""
from pathlib import Path

from dotenv import load_dotenv

for _parent in Path(__file__).resolve().parents:
    _env = _parent / ".env"
    if _env.is_file():
        load_dotenv(_env)
        break
else:
    # Fall back to cwd-based search if no .env found by walking up (e.g. installed wheel).
    load_dotenv()
