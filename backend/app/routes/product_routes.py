from flask import Blueprint, request, jsonify, current_app, send_from_directory
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from werkzeug.utils import secure_filename
import os
import mysql.connector
from app.config import Config
import uuid
import random


product_bp = Blueprint('product', __name__)

def get_db_connection():
    return mysql.connector.connect(
        host=Config.MYSQL_HOST,
        user=Config.MYSQL_USER,
        password=Config.MYSQL_PASSWORD,
        database=Config.MYSQL_DB,
        auth_plugin='mysql_native_password'
    )

def allowed_file(filename):
    return Config.allowed_file(filename)

def brand_exists(brand_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT 1 FROM product_brand WHERE id=%s AND status != '2'", (brand_id,))
    exists = cursor.fetchone() is not None
    cursor.close()
    conn.close()
    return exists

def category_exists(category_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT 1 FROM product_category WHERE id=%s AND status != '2'", (category_id,))
    exists = cursor.fetchone() is not None
    cursor.close()
    conn.close()
    return exists

@product_bp.route('', methods=['GET'])
@jwt_required()
def get_products():
    claims = get_jwt()
    user_id = get_jwt_identity()
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    query = """
        SELECT p.*, 
               b.name AS brand_name, 
               c.name AS category_name,
               p.user_id AS created_by,
               u.email AS creator_email
        FROM product p
        LEFT JOIN product_brand b ON p.brand_id = b.id
        LEFT JOIN product_category c ON p.category_id = c.id
        LEFT JOIN users u ON p.user_id = u.id
        WHERE p.status != '2'
    """
    params = []
    if not claims.get('is_admin'):
        query += " AND p.user_id = %s"
        params.append(user_id)
    query += " ORDER BY p.created_at DESC"
    cursor.execute(query, tuple(params))
    products = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(products)

@product_bp.route('/creators', methods=['GET'])
@jwt_required()
def get_product_creators():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT DISTINCT u.id, u.email
        FROM users u
        JOIN product p ON u.id = p.user_id
        WHERE p.status != '2'
    """)
    creators = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(creators)

@product_bp.route('', methods=['POST'])
@jwt_required()
def create_product():
    user_id = get_jwt_identity()
    data = request.form
    name = data.get('name', '').strip()
    description = data.get('description', '').strip()
    brand_id = data.get('brand_id')
    category_id = data.get('category_id')
    product_code = generate_unique_product_code(user_id)

    if not name or not brand_id or not category_id:
        return jsonify({'msg': 'Missing required fields'}), 400

    if not brand_exists(brand_id):
        return jsonify({'msg': 'Valid brand_id is required'}), 400
    if not category_exists(category_id):
        return jsonify({'msg': 'Valid category_id is required'}), 400

    if product_name_exists(name, brand_id, category_id, user_id):
        return jsonify({'msg': 'Product name already exists in this category and brand'}), 409

    image_path = None
    if 'image' in request.files:
        file = request.files['image']
        if file and allowed_file(file.filename):
            filename = secure_filename(file.filename)
            # Generate a unique filename to avoid collisions
            ext = filename.rsplit('.', 1)[1].lower()
            unique_filename = f"{uuid.uuid4().hex}.{ext}"
            os.makedirs(current_app.config['UPLOAD_FOLDER'], exist_ok=True)
            save_path = os.path.join(current_app.config['UPLOAD_FOLDER'], unique_filename)
            file.save(save_path)
            image_path = unique_filename
        else:
            return jsonify({'msg': 'Invalid image file'}), 400

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO product (name, description, brand_id, category_id, product_code, image_path, status, user_id, created_at, updated_at)
        VALUES (%s, %s, %s, %s, %s, %s, '1', %s, NOW(), NOW())
    """, (name, description, brand_id, category_id, product_code, image_path, user_id))
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'Product created'}), 201

@product_bp.route('/<int:product_id>', methods=['PUT'])
@jwt_required()
def update_product(product_id):
    user_id = get_jwt_identity()
    claims = get_jwt()
    data = request.form
    name = data.get('name', '').strip()
    description = data.get('description', '').strip()
    brand_id = data.get('brand_id')
    category_id = data.get('category_id')

    if not name or not brand_id or not category_id:
        return jsonify({'msg': 'Missing required fields'}), 400

    if not brand_exists(brand_id):
        return jsonify({'msg': 'Valid brand_id is required'}), 400
    if not category_exists(category_id):
        return jsonify({'msg': 'Valid category_id is required'}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM product WHERE id = %s", (product_id,))
    product = cursor.fetchone()
    if not product:
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Product not found'}), 404

    if not claims.get('is_admin') and product['user_id'] != user_id:
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Unauthorized'}), 403

    image_path = product['image_path']
    if 'image' in request.files:
        file = request.files['image']
        if file and allowed_file(file.filename):
            filename = secure_filename(file.filename)
            ext = filename.rsplit('.', 1)[1].lower()
            unique_filename = f"{uuid.uuid4().hex}.{ext}"
            os.makedirs(current_app.config['UPLOAD_FOLDER'], exist_ok=True)
            save_path = os.path.join(current_app.config['UPLOAD_FOLDER'], unique_filename)
            file.save(save_path)
            image_path = unique_filename
        elif file.filename:
            cursor.close()
            conn.close()
            return jsonify({'msg': 'Invalid image file'}), 400

    cursor.execute("""
        UPDATE product
        SET name=%s, description=%s, brand_id=%s, category_id=%s, image_path=%s, updated_at=NOW()
        WHERE id=%s
    """, (name, description, brand_id, category_id, image_path, product_id))
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'Product updated'}), 200

@product_bp.route('/<int:product_id>/status', methods=['PATCH'])
@jwt_required()
def toggle_product_status(product_id):
    claims = get_jwt()
    user_id = get_jwt_identity()
    data = request.json
    status = data.get('status')

    if status not in ['0', '1']:
        return jsonify({'msg': 'Invalid status. Must be "0" or "1".'}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM product WHERE id = %s", (product_id,))
    product = cursor.fetchone()
    if not product:
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Product not found'}), 404

    if not claims.get('is_admin') and product['user_id'] != user_id:
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Unauthorized'}), 403

    cursor.execute("UPDATE product SET status=%s, updated_at=NOW() WHERE id=%s", (status, product_id))
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'Product status updated'}), 200

@product_bp.route('/<int:product_id>/soft-delete', methods=['PATCH'])
@jwt_required()
def soft_delete_product(product_id):
    claims = get_jwt()
    if not claims.get('is_admin'):
        return jsonify({'msg': 'Admins only'}), 403

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM product WHERE id=%s", (product_id,))
    if not cursor.fetchone():
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Product not found'}), 404

    cursor.execute("UPDATE product SET status='2', updated_at=NOW() WHERE id=%s", (product_id,))
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'Product soft deleted'}), 200

# @product_bp.route('/uploads/<filename>')
# def uploaded_file(filename):
#     return send_from_directory(current_app.config['UPLOAD_FOLDER'], filename)

def product_name_exists(name, brand_id, category_id, user_id, exclude_id=None):
    conn = get_db_connection()@app.route('/uploads/<filename>')


    cursor = conn.cursor()
    query = """
        SELECT id FROM product 
        WHERE LOWER(name)=LOWER(%s) AND brand_id=%s AND category_id=%s AND user_id=%s AND status != '2'
    """
    params = [name, brand_id, category_id, user_id]
    if exclude_id:
        query += " AND id != %s"
        params.append(exclude_id)
    cursor.execute(query, params)
    exists = cursor.fetchone() is not None
    cursor.close()
    conn.close()
    return exists

def generate_unique_product_code(user_id):
    user_prefix = 'PRD'
    conn = get_db_connection()
    cursor = conn.cursor()
    while True:
        code = f"{user_prefix}{random.randint(1000, 9999)}"
        cursor.execute("SELECT id FROM product WHERE product_code=%s", (code,))
        if not cursor.fetchone():
            cursor.close()
            conn.close()
            return code
