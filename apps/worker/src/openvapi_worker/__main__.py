from dotenv import load_dotenv

# Load repo-root .env into os.environ before anything reads it: the DB session
# (packages/database) reads os.environ directly, and the agent module resolves
# LiveKit creds from Settings at import. Does not override real env vars.
load_dotenv()

from livekit.agents import cli  # noqa: E402

from .agent import server  # noqa: E402

if __name__ == "__main__":
    cli.run_app(server)
