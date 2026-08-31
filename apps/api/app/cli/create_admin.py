"""CLI command to create a new admin or promote an existing user to admin."""
import sys
from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.user import User
from app.services.auth_service import register_user


def make_admin(email: str, password: str = None, name: str = "Admin") -> None:
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == email.lower()))
        if user:
            user.role = "admin"
            db.commit()
            print(f"✅ User '{email}' promoted to admin.")
        else:
            if not password:
                print(f"❌ User '{email}' does not exist and no password provided.")
                print("Usage to create new user: python -m app.cli.create_admin <email> <password> [name]")
                sys.exit(1)
            user = register_user(db, email, password, name)
            user.role = "admin"
            db.commit()
            print(f"✅ Admin user '{email}' created successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python -m app.cli.create_admin <email> [password] [name]")
        sys.exit(1)
    email_arg = sys.argv[1]
    pass_arg = sys.argv[2] if len(sys.argv) > 2 else None
    name_arg = sys.argv[3] if len(sys.argv) > 3 else "Admin"
    make_admin(email_arg, pass_arg, name_arg)
