from flask import Blueprint, request, jsonify, current_app, send_from_directory
from flask_jwt_extended import jwt_required, get_jwt_identity
from werkzeug.utils import secure_filename
import os

product_bp = Blueprint('product', __name__)

def allowed_file(filename):
    allowed_extensions = current_app.config.get('ALLOWED_EXTENSIONS', {'png', 'jpg', 'jpeg', 'gif'})
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in allowed_extensions

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def is_admin():
    identity = get_jwt_identity()
    return identity.get('is_admin', False)

def get_user_id():
    identity = get_jwt_identity()
    return identity.get('id')

@product_bp.route('', methods=['GET'])
@jwt_required()
def get_products():
    user = get_jwt_identity()
    cursor = current_app.mysql.cursor(dictionary=True)
    if user['is_admin']:
        cursor.execute("""
            SELECT p.*, b.name AS brand_name, c.name AS category_name 
            FROM products p
            LEFT JOIN product_brands b ON p.brand_id = b.id
            LEFT JOIN product_categories c ON p.category_id = c.id
            WHERE p.status!='2'
        """)
    else:
        cursor.execute("""
            SELECT p.*, b.name AS brand_name, c.name AS category_name 
            FROM products p
            LEFT JOIN product_brands b ON p.brand_id = b.id
            LEFT JOIN product_categories c ON p.category_id = c.id
            WHERE p.status!='2' AND p.created_by=%s
        """, (user['id'],))
    products = cursor.fetchall()
    cursor.close()
    return jsonify(products)

@product_bp.route('', methods=['POST'])
@jwt_required()
def create_product():
    user = get_jwt_identity()
    data = request.form

    name = data.get('name')
    description = data.get('description')
    brand_id = data.get('brand_id')
    category_id = data.get('category_id')

    if not name or not brand_id or not category_id:
        return jsonify({'msg': 'Missing required fields'}), 400

    image_path = None
    if 'image' in request.files:
        file = request.files['image']
        if file.filename and allowed_file(file.filename):
            filename = secure_filename(file.filename)
            filepath = os.path.join(current_app.config['UPLOAD_FOLDER'], filename)
            file.save(filepath)
            image_path = filename
        else:
            return jsonify({'msg': 'Invalid image file'}), 400

    cursor = current_app.mysql.cursor()
    query = """INSERT INTO products 
               (name, description, brand_id, category_id, image_path, status, created_by)
               VALUES (%s,%s,%s,%s,%s,'1',%s)"""
    cursor.execute(query, (name, description, brand_id, category_id, image_path, user['id']))
    current_app.mysql.commit()
    cursor.close()
    return jsonify({'msg': 'Product created'}), 201

@product_bp.route('/<int:product_id>', methods=['PUT'])
@jwt_required()
def update_product(product_id):
    user = get_jwt_identity()
    data = request.form

    name = data.get('name')
    description = data.get('description')
    brand_id = data.get('brand_id')
    category_id = data.get('category_id')

    if not name or not brand_id or not category_id:
        return jsonify({'msg': 'Missing required fields'}), 400

    cursor = current_app.mysql.cursor(dictionary=True)
    cursor.execute("SELECT * FROM products WHERE id=%s", (product_id,))
    product = cursor.fetchone()

    if not product:
        cursor.close()
        return jsonify({'msg': 'Product not found'}), 404

    # Check ownership if not admin
    if not user['is_admin'] and product['created_by'] != user['id']:
        cursor.close()
        return jsonify({'msg': 'Unauthorized'}), 403

    image_path = product['image_path']
    if 'image' in request.files:
        file = request.files['image']
        if file.filename:
            if allowed_file(file.filename):
                filename = secure_filename(file.filename)
                filepath = os.path.join(current_app.config['UPLOAD_FOLDER'], filename)
                file.save(filepath)
                image_path = filename
            else:
                cursor.close()
                return jsonify({'msg': 'Invalid image file'}), 400

    update_query = """UPDATE products SET name=%s, description=%s, brand_id=%s, category_id=%s, image_path=%s, updated_at=NOW() WHERE id=%s"""
    cursor.execute(update_query, (name, description, brand_id, category_id, image_path, product_id))
    current_app.mysql.commit()
    cursor.close()
    return jsonify({'msg': 'Product updated'}), 200

@product_bp.route('/<int:product_id>/status', methods=['PATCH'])
@jwt_required()
def toggle_product_status(product_id):
    user = get_jwt_identity()
    data = request.json
    status = data.get('status')

    if status not in ['1', '2']:
        return jsonify({'msg': 'Invalid status'}), 400

    cursor = current_app.mysql.cursor(dictionary=True)
    cursor.execute("SELECT * FROM products WHERE id=%s", (product_id,))
    product = cursor.fetchone()

    if not product:
        cursor.close()
        return jsonify({'msg': 'Product not found'}), 404

    if not user['is_admin'] and product['created_by'] != user['id']:
        cursor.close()
        return jsonify({'msg': 'Unauthorized'}), 403

    cursor.execute("UPDATE products SET status=%s, updated_at=NOW() WHERE id=%s", (status, product_id))
    current_app.mysql.commit()
    cursor.close()
    return jsonify({'msg': 'Product status updated'}), 200

# Route to serve uploaded images statically
@product_bp.route('/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(current_app.config['UPLOAD_FOLDER'], filename)
