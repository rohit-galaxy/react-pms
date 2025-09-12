from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
import mysql.connector
from app.config import Config
import random

brand_bp = Blueprint('brand', __name__)

def get_db_connection():
    return mysql.connector.connect(
        host=Config.MYSQL_HOST,
        user=Config.MYSQL_USER,
        password=Config.MYSQL_PASSWORD,
        database=Config.MYSQL_DB,
        auth_plugin='mysql_native_password',
    )

def category_exists(category_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT 1 FROM product_category WHERE id=%s AND status != '2'", (category_id,))
    exists = cursor.fetchone() is not None
    cursor.close()
    conn.close()
    return exists

def brand_name_exists(name, category_id, user_id, exclude_id=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    query = "SELECT id FROM product_brand WHERE LOWER(name)=LOWER(%s) AND category_id=%s AND user_id=%s AND status != '2'"
    params = [name, category_id, user_id]
    if exclude_id:
        query += " AND id != %s"
        params.append(exclude_id)
    cursor.execute(query, params)
    exists = cursor.fetchone() is not None
    cursor.close()
    conn.close()
    return exists

def generate_unique_brand_code(user_id):
    user_prefix = 'USR'
    conn = get_db_connection()
    cursor = conn.cursor()
    while True:
        code = f"{user_prefix}{random.randint(100, 999)}"
        cursor.execute("SELECT id FROM product_brand WHERE brand_code=%s", (code,))
        if not cursor.fetchone():
            cursor.close()
            conn.close()
            return code

@brand_bp.route('', methods=['GET'])
@jwt_required()
def get_brands():
    claims = get_jwt()
    user_id = get_jwt_identity()
    category_id = request.args.get('category_id', type=int)
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    base_query = """
        SELECT b.id, b.name, b.brand_code, b.category_id, b.status, b.user_id AS created_by,
               b.created_at, b.updated_at,
               c.name AS category_name,
               u.email AS creator_email
        FROM product_brand b
        LEFT JOIN product_category c ON b.category_id = c.id
        LEFT JOIN users u ON b.user_id = u.id
        WHERE b.status != '2'
    """
    params = []
    where_clauses = []
    if category_id:
        where_clauses.append("b.category_id = %s")
        params.append(category_id)
    if not claims.get("is_admin"):
        where_clauses.append("b.user_id = %s")
        params.append(user_id)
    if where_clauses:
        base_query += " AND " + " AND ".join(where_clauses)
    base_query += " ORDER BY b.created_at DESC"
    cursor.execute(base_query, tuple(params))
    brands = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(brands)

@brand_bp.route('/categories', methods=['GET'])
@jwt_required()
def get_categories():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT c.id, c.name, c.status, c.user_id, c.created_at, c.updated_at,
               u.email AS creator_email
        FROM product_category c
        LEFT JOIN users u ON c.user_id = u.id
        WHERE c.status != '2'
    """)
    categories = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(categories)

@brand_bp.route('', methods=['POST'])
@jwt_required()
def create_brand():
    claims = get_jwt()
    user_id = get_jwt_identity()
    data = request.get_json()
    name = data.get('name', '').strip()
    category_id = data.get('category_id')
    if not name:
        return jsonify({'msg': 'Name is required'}), 400
    if not category_id or not category_exists(category_id):
        return jsonify({'msg': 'Valid category_id is required'}), 400
    if brand_name_exists(name, category_id, user_id):
        return jsonify({'msg': 'Brand name already exists in this category'}), 409
    brand_code = generate_unique_brand_code(user_id)
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO product_brand (name, brand_code, category_id, status, user_id, created_at, updated_at) VALUES (%s, %s, %s, '1', %s, NOW(), NOW())",
        (name, brand_code, category_id, user_id)
    )
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'Brand created'}), 201

@brand_bp.route('/<int:brand_id>', methods=['PUT'])
@jwt_required()
def update_brand(brand_id):
    claims = get_jwt()
    user_id = get_jwt_identity()
    data = request.get_json()
    name = data.get('name', '').strip()
    category_id = data.get('category_id')
    if not name:
        return jsonify({'msg': 'Name is required'}), 400
    if not category_id or not category_exists(category_id):
        return jsonify({'msg': 'Valid category_id is required'}), 400
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM product_brand WHERE id=%s", (brand_id,))
    if not cursor.fetchone():
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Brand not found'}), 404
    # Ownership check removed to allow all logged-in users to update brands
    if brand_name_exists(name, category_id, user_id, exclude_id=brand_id):
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Brand name already exists in this category'}), 409
    cursor.execute(
        "UPDATE product_brand SET name=%s, category_id=%s, updated_at=NOW() WHERE id=%s",
        (name, category_id, brand_id)
    )
    if cursor.rowcount == 0:
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Brand not found or unauthorized'}), 404
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'Brand updated'}), 200

@brand_bp.route('/<int:brand_id>/status', methods=['PATCH'])
@jwt_required()
def toggle_brand_status(brand_id):
    claims = get_jwt()
    if not claims.get('is_admin'):
        return jsonify({'msg': 'Admins only'}), 403
    data = request.get_json()
    status = data.get('status')
    if status not in ['0', '1']:
        return jsonify({'msg': 'Invalid status value'}), 400
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "UPDATE product_brand SET status=%s, updated_at=NOW() WHERE id=%s",
        (status, brand_id)
    )
    if cursor.rowcount == 0:
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Brand not found'}), 404
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'Status updated'}), 200

@brand_bp.route('/<int:brand_id>/soft-delete', methods=['PATCH'])
@jwt_required()
def soft_delete_brand(brand_id):
    claims = get_jwt()
    if not claims.get('is_admin'):
        return jsonify({'msg': 'Admins only'}), 403
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM product_brand WHERE id=%s", (brand_id,))
    if not cursor.fetchone():
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Brand not found'}), 404
    cursor.execute(
        "UPDATE product_brand SET status='2', updated_at=NOW() WHERE id=%s",
        (brand_id,)
    )
    # Soft delete products under brand
    cursor.execute(
        "UPDATE product SET status='2' WHERE brand_id=%s",
        (brand_id,)
    )
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'Brand soft deleted'}), 200
