from app.core.database import engine, SessionLocal
from app.models import Base, User
from app.models.user import UserRole
from app.core.security import get_password_hash

# Create tables
Base.metadata.create_all(bind=engine)
print('Database tables created')

# Create session
db = SessionLocal()

# Check if admin exists
admin = db.query(User).filter(User.email == 'admin@taskflow.com').first()

if not admin:
    # Create admin user
    admin = User(
        email='admin@taskflow.com',
        hashed_password=get_password_hash('admin123'),
        first_name='Admin',
        last_name='User',
        role=UserRole.ADMIN
    )
    db.add(admin)
    db.commit()
    print('Admin user created!')
    print('Email: admin@taskflow.com')
    print('Password: admin123')
else:
    print('Admin user already exists')
    
db.close()
print('Database initialization complete!')