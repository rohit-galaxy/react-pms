from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import app

brand_bp = Blueprint('brand', __name__)

def is_admin():
    identity = get_jwt_identity()
    return identity.get('is_admin', False)

def get_user_id():
    identity = get_jwt_identity()
    return identity.get('id')

@brand_bp.route('', methods=['GET'])
@jwt_required()
def get_brands():
    cursor = app.mysql.cursor(dictionary=True)
    cursor.execute("SELECT * FROM product_brands WHERE status!='2'")
    brands = cursor.fetchall()
    cursor.close()
    return jsonify(brands)

@brand_bp.route('', methods=['POST'])
@jwt_required()
def create_brand():
    user = get_jwt_identity()
    if not is_admin():
        return jsonify({'msg': 'Admins only'}), 403
    
    data = request.json
    name = data.get('name')
    if not name:
        return jsonify({'msg': 'Name is required'}), 400

    cursor = app.mysql.cursor()
    cursor.execute("INSERT INTO product_brands (name, status) VALUES (%s, '1')", (name,))
    app.mysql.commit()
    cursor.close()
    return jsonify({'msg': 'Brand created'}), 201

@brand_bp.route('/<int:brand_id>', methods=['PUT'])
@jwt_required()
def update_brand(brand_id):
    if not is_admin():
        return jsonify({'msg': 'Admins only'}), 403

    data = request.json
    name = data.get('name')
    if not name:
        return jsonify({'msg': 'Name is required'}), 400

    cursor = app.mysql.cursor()
    cursor.execute("UPDATE product_brands SET name=%s, updated_at=NOW() WHERE id=%s", (name, brand_id))
    app.mysql.commit()
    cursor.close()
    return jsonify({'msg': 'Brand updated'}), 200

@brand_bp.route('/<int:brand_id>/status', methods=['PATCH'])
@jwt_required()
def toggle_brand_status(brand_id):
    if not is_admin():
        return jsonify({'msg': 'Admins only'}), 403

    data = request.json
    status = data.get('status')
    if status not in ['1', '2']:
        return jsonify({'msg': 'Invalid status value'}), 400

    cursor = app.mysql.cursor()
    cursor.execute("UPDATE product_brands SET status=%s, updated_at=NOW() WHERE id=%s", (status, brand_id))
    app.mysql.commit()
    cursor.close()
    return jsonify({'msg': 'Status updated'}), 200
