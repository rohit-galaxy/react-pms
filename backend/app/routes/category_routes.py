from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app import app

category_bp = Blueprint('category', __name__)

def is_admin():
    identity = get_jwt_identity()
    return identity.get('is_admin', False)

@category_bp.route('', methods=['GET'])
@jwt_required()
def get_categories():
    cursor = app.mysql.cursor(dictionary=True)
    cursor.execute("SELECT * FROM product_categories WHERE status!='2'")
    categories = cursor.fetchall()
    cursor.close()
    return jsonify(categories)

@category_bp.route('', methods=['POST'])
@jwt_required()
def create_category():
    if not is_admin():
        return jsonify({'msg': 'Admins only'}), 403

    data = request.json
    name = data.get('name')
    if not name:
        return jsonify({'msg': 'Name is required'}), 400

    cursor = app.mysql.cursor()
    cursor.execute("INSERT INTO product_categories (name, status) VALUES (%s, '1')", (name,))
    app.mysql.commit()
    cursor.close()
    return jsonify({'msg': 'Category created'}), 201

@category_bp.route('/<int:category_id>', methods=['PUT'])
@jwt_required()
def update_category(category_id):
    if not is_admin():
        return jsonify({'msg': 'Admins only'}), 403
        
    data = request.json
    name = data.get('name')
    if not name:
        return jsonify({'msg': 'Name is required'}), 400

    cursor = app.mysql.cursor()
    cursor.execute("UPDATE product_categories SET name=%s, updated_at=NOW() WHERE id=%s", (name, category_id))
    app.mysql.commit()
    cursor.close()
    return jsonify({'msg': 'Category updated'}), 200

@category_bp.route('/<int:category_id>/status', methods=['PATCH'])
@jwt_required()
def toggle_category_status(category_id):
    if not is_admin():
        return jsonify({'msg': 'Admins only'}), 403

    data = request.json
    status = data.get('status')
    if status not in ['1', '2']:
        return jsonify({'msg': 'Invalid status'}), 400

    cursor = app.mysql.cursor()
    cursor.execute("UPDATE product_categories SET status=%s, updated_at=NOW() WHERE id=%s", (status, category_id))
    app.mysql.commit()
    cursor.close()
    return jsonify({'msg': 'Status updated'}), 200
