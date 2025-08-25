from app.core.database import engine, SessionLocal
from app.models import Base, User
from app.models.user import UserRole
from app.core.security import get_password_hash

# Create tables
Base.metadata.create_all(bind=engine)
print('Database tables created')

# Create session
db = SessionLocal()

# Create test admin user
test_admin_email = 'testadmin@example.com'
test_admin = db.query(User).filter(User.email == test_admin_email).first()

if not test_admin:
    # Create test admin user
    test_admin = User(
        email=test_admin_email,
        hashed_password=get_password_hash('password123'),
        first_name='Test',
        last_name='Admin',
        role=UserRole.ADMIN
    )
    db.add(test_admin)
    db.commit()
    print('Test admin user created!')
    print(f'Email: {test_admin_email}')
    print('Password: password123')
else:
    print('Test admin user already exists')

# Also create a test manager
test_manager_email = 'manager@example.com'
test_manager = db.query(User).filter(User.email == test_manager_email).first()

if not test_manager:
    test_manager = User(
        email=test_manager_email,
        hashed_password=get_password_hash('manager123'),
        first_name='Test',
        last_name='Manager',
        role=UserRole.MANAGER
    )
    db.add(test_manager)
    db.commit()
    print('Test manager user created!')
    print(f'Email: {test_manager_email}')
    print('Password: manager123')
else:
    print('Test manager user already exists')
    
db.close()
print('Test users creation complete!')