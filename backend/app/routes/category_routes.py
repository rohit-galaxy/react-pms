from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
import mysql.connector
from app.config import Config

category_bp = Blueprint('category', __name__)

def get_db_connection():
    return mysql.connector.connect(
        host=Config.MYSQL_HOST,
        user=Config.MYSQL_USER,
        password=Config.MYSQL_PASSWORD,
        database=Config.MYSQL_DB,
        auth_plugin='mysql_native_password'
    )

@category_bp.route('', methods=['GET'])
@jwt_required()
def get_categories():
    claims = get_jwt()
    user_id = get_jwt_identity()
    is_admin = claims.get('is_admin', False)
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    if is_admin:
        query = "SELECT * FROM product_category WHERE status != '2' ORDER BY created_at DESC"
        cursor.execute(query)
    else:
        query = "SELECT * FROM product_category WHERE status != '2' AND user_id=%s ORDER BY created_at DESC"
        cursor.execute(query, (user_id,))
    categories = cursor.fetchall()
    for category in categories:
        cursor2 = conn.cursor(dictionary=True)
        cursor2.execute(
            "SELECT id, name, status FROM product_brand WHERE category_id=%s AND status != '2'",
            (category["id"],),
        )
        category["brands"] = cursor2.fetchall()
        cursor2.close()
    cursor.close()
    conn.close()
    return jsonify(categories)

@category_bp.route('', methods=['POST'])
@jwt_required()
def create_category():
    claims = get_jwt()
    user_id = get_jwt_identity()
    user_email = claims.get('email', '')
    created_by = user_email.split('@')[0] if user_email else 'unknown'

    data = request.json
    name = data.get('name', '').strip()
    if not name:
        return jsonify({'msg': 'Name is required'}), 400

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT 1 FROM product_category WHERE LOWER(name) = LOWER(%s) AND user_id=%s AND status != '2'",
        (name, user_id),
    )
    if cursor.fetchone():
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Category name already exists'}), 409

    cursor.execute(
        "INSERT INTO product_category (name, status, user_id, created_by, created_at, updated_at) VALUES (%s, '1', %s, %s, NOW(), NOW())",
        (name, user_id, created_by),
    )
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'Category created'}), 201

@category_bp.route('/<int:category_id>', methods=['PUT'])
@jwt_required()
def update_category(category_id):
    try:
        claims = get_jwt()
        user_id = get_jwt_identity()

        data = request.get_json()
        if not data:
            return jsonify({'msg': 'Missing or invalid JSON body'}), 400

        name = data.get('name', '').strip()
        if not name:
            return jsonify({'msg': 'Name is required'}), 400

        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute("SELECT id FROM product_category WHERE id=%s", (category_id,))
        cat = cursor.fetchone()
        if not cat:
            cursor.close()
            conn.close()
            return jsonify({'msg': 'Category not found'}), 404

        cursor.execute(
    """
    SELECT 1 FROM product_category
    WHERE LOWER(name) = LOWER(%s)
      AND id != %s
      AND user_id = %s
      AND status != '2'
    """,
    (name, category_id, user_id),
)

        if cursor.fetchone():
            cursor.close()
            conn.close()
            return jsonify({'msg': 'Category name already exists'}), 409


        cursor.execute(
            "UPDATE product_category SET name=%s, updated_at=NOW() WHERE id=%s",
            (name, category_id),
        )
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Category updated'}), 200
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'msg': 'Internal server error', 'error': str(e)}), 500

@category_bp.route('/<int:category_id>/status', methods=['PATCH'])
@jwt_required()
def toggle_category_status(category_id):
    claims = get_jwt()
    user_id = get_jwt_identity()
    if not claims.get('is_admin'):
        return jsonify({'msg': 'Admins only'}), 403

    data = request.json
    status = data.get('status')
    # Accept only '0' or '1' for toggle (inactive or active)
    if status not in ['0', '1']:
        return jsonify({'msg': 'Invalid status'}), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT user_id FROM product_category WHERE id=%s", (category_id,))
    row = cursor.fetchone()
    if not row:
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Category not found'}), 404

    cursor.execute(
        "UPDATE product_category SET status=%s, updated_at=NOW() WHERE id=%s",
        (status, category_id)
    )
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'Status updated'}), 200

@category_bp.route('/check-name', methods=['GET'])
@jwt_required()
def check_category_name():
    claims = get_jwt()
    user_id = get_jwt_identity()
    name = request.args.get('name', '').strip()
    exclude_id = request.args.get('exclude_id', type=int)

    if not name:
        return jsonify({'exists': False})

    conn = get_db_connection()
    cursor = conn.cursor()
    query = "SELECT id FROM product_category WHERE LOWER(name) = LOWER(%s) AND user_id=%s AND status != '2'"
    params = [name, user_id]
    if exclude_id:
        query += " AND id != %s"
        params.append(exclude_id)
    cursor.execute(query, tuple(params))
    exists = cursor.fetchone() is not None
    cursor.close()
    conn.close()
    return jsonify({'exists': exists})

@category_bp.route('/<int:category_id>/soft-delete', methods=['PATCH'])
@jwt_required()
def soft_delete_category(category_id):
    claims = get_jwt()
    if not claims.get('is_admin'):
        return jsonify({'msg': 'Admins only'}), 403

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT id FROM product_category WHERE id=%s", (category_id,))
    if not cursor.fetchone():
        cursor.close()
        conn.close()
        return jsonify({'msg': 'Category not found'}), 404

    # Soft delete the category and cascade soft delete to brands/products
    cursor.execute(
        "UPDATE product_category SET status='2', updated_at=NOW() WHERE id=%s",
        (category_id,)
    )
    cursor.execute(
        "UPDATE product_brand SET status='2' WHERE category_id=%s AND status != '2'",
        (category_id,)
    )
    cursor.execute(
        """
        UPDATE product
        SET status='2'
        WHERE brand_id IN (
          SELECT id FROM product_brand WHERE category_id=%s
        )
        AND status != '2'
        """,
        (category_id,)
    )
    conn.commit()
    cursor.close()
    conn.close()
    return jsonify({'msg': 'Category soft deleted'}), 200
