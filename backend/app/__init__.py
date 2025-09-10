from flask import Flask
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_bcrypt import Bcrypt
import mysql.connector
from .config import Config
import os

app = Flask(__name__)
app.config.from_object(Config)

CORS(app)
jwt = JWTManager(app)
bcrypt = Bcrypt(app)

# Create MySQL connection pool
app.mysql = mysql.connector.connect(
    host=Config.MYSQL_HOST,
    user=Config.MYSQL_USER,
    password=Config.MYSQL_PASSWORD,
    database=Config.MYSQL_DB,
    auth_plugin='mysql_native_password',
    autocommit=True
)

# Create uploads folder if doesn't exist
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

from .routes.auth_routes import auth_bp
from .routes.user_routes import user_bp
from .routes.product_routes import product_bp
from .routes.brand_routes import brand_bp
from .routes.category_routes import category_bp

app.register_blueprint(auth_bp, url_prefix='/auth')
app.register_blueprint(user_bp, url_prefix='/users')
app.register_blueprint(product_bp, url_prefix='/products')
app.register_blueprint(brand_bp, url_prefix='/brands')
app.register_blueprint(category_bp, url_prefix='/categories')
