from app import app
from flask import current_app

def fetch_all_users():
    cursor = current_app.mysql.cursor(dictionary=True)
    cursor.execute("SELECT id, first_name, last_name, email, is_admin, status FROM users")
    users = cursor.fetchall()
    cursor.close()
    return users

def update_user_status(user_id, status):
    cursor = current_app.mysql.cursor()
    cursor.execute("UPDATE users SET status=%s WHERE id=%s", (status, user_id))
    current_app.mysql.commit()
    cursor.close()

def get_user_by_email(email):
    cursor = current_app.mysql.cursor(dictionary=True)
    cursor.execute("SELECT * FROM users WHERE email=%s", (email,))
    user = cursor.fetchone()
    cursor.close()
    return user

def insert_user(first_name, last_name, email, hashed_password):
    cursor = current_app.mysql.cursor()
    cursor.execute("""
        INSERT INTO users (first_name, last_name, email, password, status, is_admin)
        VALUES (%s, %s, %s, %s, '1', FALSE)
    """, (first_name, last_name, email, hashed_password))
    current_app.mysql.commit()
    cursor.close()

# Similar helper methods for products

def fetch_products(is_admin, user_id=None):
    cursor = current_app.mysql.cursor(dictionary=True)
    if is_admin:
        cursor.execute("""
            SELECT p.*, b.name AS brand_name, c.name AS category_name 
            FROM products p
            LEFT JOIN product_brands b ON p.brand_id = b.id
            LEFT JOIN product_categories c ON p.category_id = c.id
            WHERE p.status != '2'
        """)
    else:
        cursor.execute("""
            SELECT p.*, b.name AS brand_name, c.name AS category_name 
            FROM products p
            LEFT JOIN product_brands b ON p.brand_id = b.id
            LEFT JOIN product_categories c ON p.category_id = c.id
            WHERE p.status != '2' AND p.created_by = %s
        """, (user_id,))
    products = cursor.fetchall()
    cursor.close()
    return products

def insert_product(name, description, brand_id, category_id, image_path, created_by):
    cursor = current_app.mysql.cursor()
    cursor.execute("""
        INSERT INTO products (name, description, brand_id, category_id, image_path, status, created_by)
        VALUES (%s, %s, %s, %s, %s, '1', %s)
    """, (name, description, brand_id, category_id, image_path, created_by))
    current_app.mysql.commit()
    cursor.close()

def get_product_by_id(product_id):
    cursor = current_app.mysql.cursor(dictionary=True)
    cursor.execute("SELECT * FROM products WHERE id=%s", (product_id,))
    product = cursor.fetchone()
    cursor.close()
    return product

def update_product(product_id, name, description, brand_id, category_id, image_path):
    cursor = current_app.mysql.cursor()
    cursor.execute("""
        UPDATE products SET name=%s, description=%s, brand_id=%s, category_id=%s, image_path=%s, updated_at=NOW()
        WHERE id=%s
    """, (name, description, brand_id, category_id, image_path, product_id))
    current_app.mysql.commit()
    cursor.close()

def update_product_status(product_id, status):
    cursor = current_app.mysql.cursor()
    cursor.execute("UPDATE products SET status=%s, updated_at=NOW() WHERE id=%s", (status, product_id))
    current_app.mysql.commit()
    cursor.close()


# Helper methods for brands

def fetch_brands():
    cursor = current_app.mysql.cursor(dictionary=True)
    cursor.execute("SELECT * FROM product_brands WHERE status != '2'")
    brands = cursor.fetchall()
    cursor.close()
    return brands

def insert_brand(name):
    cursor = current_app.mysql.cursor()
    cursor.execute("INSERT INTO product_brands (name, status) VALUES (%s, '1')", (name,))
    current_app.mysql.commit()
    cursor.close()

def update_brand(brand_id, name):
    cursor = current_app.mysql.cursor()
    cursor.execute("UPDATE product_brands SET name=%s, updated_at=NOW() WHERE id=%s", (name, brand_id))
    current_app.mysql.commit()
    cursor.close()

def update_brand_status(brand_id, status):
    cursor = current_app.mysql.cursor()
    cursor.execute("UPDATE product_brands SET status=%s, updated_at=NOW() WHERE id=%s", (status, brand_id))
    current_app.mysql.commit()
    cursor.close()

# Helper methods for categories

def fetch_categories():
    cursor = current_app.mysql.cursor(dictionary=True)
    cursor.execute("SELECT * FROM product_categories WHERE status != '2'")
    categories = cursor.fetchall()
    cursor.close()
    return categories

def insert_category(name):
    cursor = current_app.mysql.cursor()
    cursor.execute("INSERT INTO product_categories (name, status) VALUES (%s, '1')", (name,))
    current_app.mysql.commit()
    cursor.close()

def update_category(category_id, name):
    cursor = current_app.mysql.cursor()
    cursor.execute("UPDATE product_categories SET name=%s, updated_at=NOW() WHERE id=%s", (name, category_id))
    current_app.mysql.commit()
    cursor.close()

def update_category_status(category_id, status):
    cursor = current_app.mysql.cursor()
    cursor.execute("UPDATE product_categories SET status=%s, updated_at=NOW() WHERE id=%s", (status, category_id))
    current_app.mysql.commit()
    cursor.close()
