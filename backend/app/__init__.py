from flask import Flask, send_from_directory
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_bcrypt import Bcrypt
import os
from .config import Config

app = Flask(__name__)
app.config.from_object(Config)

# Enable CORS
CORS(app, origins=["http://localhost:5173"], supports_credentials=True)

# Initialize extensions
jwt = JWTManager(app)
bcrypt = Bcrypt(app)

# Ensure uploads folder exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# Import blueprints
from .routes.auth_routes import auth_bp
from .routes.user_routes import user_bp
from .routes.product_routes import product_bp
from .routes.brand_routes import brand_bp
from .routes.category_routes import category_bp

# Register blueprints
app.register_blueprint(auth_bp, url_prefix='/auth')
app.register_blueprint(user_bp, url_prefix='/users')
app.register_blueprint(product_bp, url_prefix='/products')
app.register_blueprint(brand_bp, url_prefix='/brands')
app.register_blueprint(category_bp, url_prefix='/categories')

# Serve uploaded files directly at /uploads/<filename>
@app.route('/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(Config.UPLOAD_FOLDER, filename)
