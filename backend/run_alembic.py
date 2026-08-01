import sys
from alembic.config import Config
from alembic import command

def main():
    alembic_cfg = Config("alembic.ini")
    
    # Check arguments
    if len(sys.argv) < 2:
        print("Usage: python run_alembic.py [revision|upgrade] [options...]")
        sys.exit(1)
        
    cmd = sys.argv[1]
    if cmd == "revision":
        message = sys.argv[2] if len(sys.argv) > 2 else "migration"
        print(f"Generating revision with message: {message}")
        command.revision(alembic_cfg, autogenerate=True, message=message)
    elif cmd == "upgrade":
        target = sys.argv[2] if len(sys.argv) > 2 else "head"
        print(f"Upgrading database to: {target}")
        command.upgrade(alembic_cfg, target)
    else:
        print(f"Unknown command: {cmd}")

if __name__ == "__main__":
    main()
