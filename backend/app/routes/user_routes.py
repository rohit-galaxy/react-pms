from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
import mysql.connector
from app.config import Config

user_bp = Blueprint('user', __name__)

def get_db_connection():
    return mysql.connector.connect(
        host=Config.MYSQL_HOST,
        user=Config.MYSQL_USER,
        password=Config.MYSQL_PASSWORD,
        database=Config.MYSQL_DB,
        auth_plugin='mysql_native_password'
    )

def get_user_info(user_id):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT id, is_admin FROM users WHERE id=%s", (user_id,))
    user = cursor.fetchone()
    cursor.close()
    conn.close()
    return user

@user_bp.route('', methods=['GET'])
@jwt_required()
def get_users():
    claims = get_jwt()
    if not claims.get('is_admin'):
        return jsonify({'msg': 'Admins only'}), 403

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT id, first_name, last_name, email, is_admin, status FROM users WHERE status != '2'")
    users = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(users)

@user_bp.route('/<int:user_id>/status', methods=['PATCH'])
@jwt_required()
def update_status(user_id):
    claims = get_jwt()
    if not claims.get('is_admin'):
        return jsonify({'msg': 'Admins only'}), 403

    data = request.json
    status = data.get('status')
    if status not in ['0', '1']:
        return jsonify({'msg': 'Invalid status value'}), 400


    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE users SET status=%s WHERE id=%s", (status, user_id))
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'Status updated'}), 200
@user_bp.route('/<int:user_id>', methods=['PUT'])
@jwt_required()
def update_user(user_id):
    claims = get_jwt()
    if not claims.get('is_admin'):
        return jsonify({'msg': 'Admins only'}), 403

    data = request.json
    if not data:
        return jsonify({'msg': 'Invalid request body'}), 400

    first_name = data.get('first_name', '').strip()
    last_name = data.get('last_name', '').strip()
    email = data.get('email', '').strip()
    is_admin = bool(data.get('is_admin', False))

    if not first_name or not last_name or not email:
        return jsonify({'msg': 'Missing required fields'}), 400

    conn = get_db_connection()
    cursor = conn.cursor()

    # Email uniqueness check
    cursor.execute(
        "SELECT id FROM users WHERE LOWER(email) = LOWER(%s) AND id != %s AND status != '2'",
        (email, user_id)
    )
    if cursor.fetchone():
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Email already in use'}), 409

    cursor.execute(
        """
        UPDATE users
        SET first_name=%s, last_name=%s, email=%s, is_admin=%s, updated_at=NOW()
        WHERE id=%s AND status != '2'
        """,
        (first_name, last_name, email, is_admin, user_id)
    )
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'User updated'}), 200

@user_bp.route('/<int:user_id>/soft-delete', methods=['PATCH'])
@jwt_required()
def soft_delete_user(user_id):
    claims = get_jwt()
    if not claims.get('is_admin'):
        return jsonify({'msg': 'Admins only'}), 403

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    cursor.execute("SELECT id FROM users WHERE id=%s AND status != '2'", (user_id,))
    if not cursor.fetchone():
        cursor.close()
        conn.close()
        return jsonify({'msg': 'User not found'}), 404

    cursor.execute(
        "UPDATE users SET status='2', updated_at=NOW() WHERE id=%s",
        (user_id,)
    )
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'User soft deleted'}), 200

@user_bp.route('/check-email', methods=['GET'])
@jwt_required()
def check_email():
    claims = get_jwt()
    if not claims.get('is_admin'):
        return jsonify({'msg': 'Admins only'}), 403

    email = request.args.get('email', '').strip().lower()
    exclude_id = request.args.get('exclude_id', type=int)

    if not email:
        return jsonify({'exists': False})

    conn = get_db_connection()
    cursor = conn.cursor()
    query = "SELECT id FROM users WHERE LOWER(email) = %s AND status != '2'"
    params = [email]
    if exclude_id:
        query += " AND id != %s"
        params.append(exclude_id)

    cursor.execute(query, tuple(params))
    exists = cursor.fetchone() is not None
    cursor.close()
    conn.close()
    return jsonify({'exists': exists})

@user_bp.route('', methods=['POST'])
@jwt_required()
def create_user():
    claims = get_jwt()
    if not claims.get('is_admin'):
        return jsonify({'msg': 'Admins only'}), 403

    data = request.json
    first_name = data.get('first_name', '').strip()
    last_name = data.get('last_name', '').strip()
    email = data.get('email', '').strip()
    is_admin = bool(data.get('is_admin', False))
    password = data.get('password', '').strip()  # Hash this in real app!

    if not first_name or not last_name or not email or not password:
        return jsonify({'msg': 'Missing required fields'}), 400

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT id FROM users WHERE LOWER(email) = %s AND status != '2'", (email,))
    if cursor.fetchone():
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Email already exists'}), 409

    cursor.execute(
        """
        INSERT INTO users (first_name, last_name, email, password, is_admin, status, created_at, updated_at)
        VALUES (%s, %s, %s, %s, %s, '1', NOW(), NOW())
        """,
        (first_name, last_name, email, password, is_admin)
    )
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'User created'}), 201
