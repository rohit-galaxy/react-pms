from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import create_access_token
from flask_bcrypt import Bcrypt
import re
import mysql.connector
from app.config import Config  # Adjust import path if needed

auth_bp = Blueprint('auth', __name__)
bcrypt = Bcrypt()

EMAIL_REGEX = r"(^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$)"

def get_db_connection():
    return mysql.connector.connect(
        host=Config.MYSQL_HOST,
        user=Config.MYSQL_USER,
        password=Config.MYSQL_PASSWORD,
        database=Config.MYSQL_DB,
        auth_plugin='mysql_native_password'
    )

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.json
    first_name = data.get('first_name')
    last_name = data.get('last_name')
    email = data.get('email')
    password = data.get('password')

    if not all([first_name, last_name, email, password]):
        return jsonify({'msg': 'All fields are required'}), 400

    if not re.match(EMAIL_REGEX, email):
        return jsonify({'msg': 'Invalid email format'}), 400
    
    if len(password) < 6:
        return jsonify({'msg': 'Password must be at least 6 characters'}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT id FROM users WHERE email=%s", (email,))
    if cursor.fetchone():
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Email already registered'}), 409

    hashed = bcrypt.generate_password_hash(password).decode('utf-8')
    query = ("INSERT INTO users (first_name, last_name, email, password, status, is_admin) "
             "VALUES (%s, %s, %s, %s, '1', FALSE)")
    cursor.execute(query, (first_name, last_name, email, hashed))
    conn.commit()
    cursor.close()
    conn.close()

    return jsonify({'msg': 'User registered successfully'}), 201


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.json
    email = data.get('email')
    password = data.get('password')
    if not email or not password:
        return jsonify({'msg': 'Email and password required'}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM users WHERE email=%s AND status='1'", (email,))
    user = cursor.fetchone()
    cursor.close()
    conn.close()

    if not user or not bcrypt.check_password_hash(user['password'], password):
        return jsonify({'msg': 'Invalid credentials'}), 401

    access_token = create_access_token(
        identity=str(user['id']),
        additional_claims={
            "email": user['email'],
            "is_admin": user['is_admin'],
            "first_name": user['first_name']
        }
    )

    return jsonify({'access_token': access_token, 'user': {
        "id": user['id'],
        "email": user['email'],
        "is_admin": user['is_admin'],
        "first_name": user['first_name']
    }}), 200
