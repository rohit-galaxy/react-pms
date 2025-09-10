from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token
from app import app, bcrypt
import re

auth_bp = Blueprint('auth', __name__)

EMAIL_REGEX = r"(^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$)"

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

    cursor = app.mysql.cursor(dictionary=True)
    cursor.execute("SELECT id FROM users WHERE email=%s", (email,))
    if cursor.fetchone():
        return jsonify({'msg': 'Email already registered'}), 409

    hashed = bcrypt.generate_password_hash(password).decode('utf-8')
    query = ("INSERT INTO users (first_name, last_name, email, password, status, is_admin) "
             "VALUES (%s, %s, %s, %s, '1', FALSE)")
    cursor.execute(query, (first_name, last_name, email, hashed))
    app.mysql.commit()
    cursor.close()

    return jsonify({'msg': 'User registered successfully'}), 201

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.json
    email = data.get('email')
    password = data.get('password')
    if not email or not password:
        return jsonify({'msg': 'Email and password required'}), 400

    cursor = app.mysql.cursor(dictionary=True)
    cursor.execute("SELECT * FROM users WHERE email=%s AND status='1'", (email,))
    user = cursor.fetchone()
    cursor.close()

    if not user or not bcrypt.check_password_hash(user['password'], password):
        return jsonify({'msg': 'Invalid credentials'}), 401

    identity = {'id': user['id'], 'email': user['email'], 'is_admin': user['is_admin'], 'first_name': user['first_name']}
    access_token = create_access_token(identity=identity)
    return jsonify({'access_token': access_token, 'user': identity}), 200
