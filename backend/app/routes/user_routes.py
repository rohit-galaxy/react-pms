from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import app

user_bp = Blueprint('user', __name__)

def is_admin():
    identity = get_jwt_identity()
    return identity.get('is_admin', False)

@user_bp.route('', methods=['GET'])
@jwt_required()
def get_users():
    if not is_admin():
        return jsonify({'msg': 'Admins only'}), 403

    cursor = app.mysql.cursor(dictionary=True)
    cursor.execute("SELECT id, first_name, last_name, email, is_admin, status FROM users")
    users = cursor.fetchall()
    cursor.close()
    return jsonify(users)

@user_bp.route('/<int:user_id>/status', methods=['PATCH'])
@jwt_required()
def update_status(user_id):
    if not is_admin():
        return jsonify({'msg': 'Admins only'}), 403

    data = request.json
    status = data.get('status')
    if status not in ['1', '2']:
        return jsonify({'msg': 'Invalid status value'}), 400

    cursor = app.mysql.cursor()
    cursor.execute("UPDATE users SET status=%s WHERE id=%s", (status, user_id))
    app.mysql.commit()
    cursor.close()
    return jsonify({'msg': 'Status updated'}), 200
