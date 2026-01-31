import os
import json
from flask import Flask, jsonify, request, render_template
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy

app = Flask(__name__, template_folder='../FRONTEND/templates', static_folder='../FRONTEND/static')
CORS(app)

# --- BASE DE DATOS ---
basedir = os.path.abspath(os.path.dirname(__file__))
db_folder = os.path.join(basedir, 'database')
db_path = os.path.join(db_folder, 'contaduria.db')

if not os.path.exists(db_folder):
    os.makedirs(db_folder)

app.config['SQLALCHEMY_DATABASE_URI'] = f'sqlite:///{db_path}'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)

# --- MODELOS ---

class Cliente(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(100), nullable=False)
    tipo = db.Column(db.String(50), nullable=False)
    fichas = db.relationship('Ficha', backref='cliente', lazy=True, cascade="all, delete-orphan")

    def to_dict(self):
        # --- AQUÍ VA EL CÁLCULO (En el Cliente) ---
        # El cliente recorre SUS fichas y suma las que no están pagadas
        saldo_total = sum(ficha.honorarios for ficha in self.fichas if not ficha.pagado)

        return {
            "id": self.id,
            "nombre": self.nombre,
            "tipo": self.tipo,
            "saldo_adeudado": saldo_total, # Enviamos el total calculado
            "fichas": [ficha.to_dict() for ficha in self.fichas]
        }

class Ficha(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    mes = db.Column(db.String(50), nullable=False)
    completadas_json = db.Column(db.Text, default='[]')
    cliente_id = db.Column(db.Integer, db.ForeignKey('cliente.id'), nullable=False)
    
    # CAMPOS FINANCIEROS
    honorarios = db.Column(db.Integer, default=0)
    pagado = db.Column(db.Boolean, default=False)
    fecha_pago = db.Column(db.String(20), nullable=True)

    def to_dict(self):
        # --- AQUÍ NO VA NINGÚN CÁLCULO ---
        # La ficha solo devuelve sus propios datos
        return {
            "id": self.id,
            "mes": self.mes,
            "completadas": json.loads(self.completadas_json),
            "honorarios": self.honorarios,
            "pagado": self.pagado,
            "fecha_pago": self.fecha_pago
        }

# --- DATOS TAREAS ---
TAREAS_MONOTRIBUTO = ["Armado de VEP", "Liquidación IIBB", "Creación de Facturas", "Liquidación Municipal"]
TAREAS_RI = ["VEP Autónomos", "Declaración de IVA", "Libro IVA Digital", "Liquidación IIBB", "Subdiario Ventas/Compras", "Liquidación Municipal", "Creación de Facturas"]

# --- INICIALIZAR ---
def inicializar_db():
    with app.app_context():
        db.create_all()
        if not Cliente.query.first():
            print("Creando datos de prueba...")
            c1 = Cliente(nombre="Cliente Ejemplo", tipo="Monotributista")
            db.session.add(c1)
            db.session.commit()
            f1 = Ficha(mes="Mes Actual", cliente_id=c1.id, honorarios=15000)
            db.session.add(f1)
            db.session.commit()

# --- RUTAS ---
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/clientes', methods=['GET'])
def obtener_datos():
    clientes_db = Cliente.query.all()
    respuesta = []
    for cliente in clientes_db:
        tareas = TAREAS_MONOTRIBUTO if cliente.tipo == 'Monotributista' else TAREAS_RI
        data = cliente.to_dict()
        data['tareas_posibles_ref'] = tareas 
        respuesta.append(data)
    return jsonify(respuesta)

@app.route('/api/crear_cliente', methods=['POST'])
def crear_cliente():
    data = request.get_json()
    nuevo = Cliente(nombre=data['nombre'], tipo=data['tipo'])
    db.session.add(nuevo)
    db.session.commit()
    # Ficha inicial
    ficha = Ficha(mes="Inicio", cliente_id=nuevo.id, honorarios=0)
    db.session.add(ficha)
    db.session.commit()
    return jsonify({"status": "ok"})

@app.route('/api/agregar_ficha', methods=['POST'])
def agregar_ficha():
    data = request.get_json()
    nueva = Ficha(mes=data['mes'], cliente_id=data['cliente_id'], honorarios=0)
    db.session.add(nueva)
    db.session.commit()
    return jsonify({"status": "ok"})

@app.route('/api/toggle_tarea', methods=['POST'])
def toggle_tarea():
    data = request.get_json()
    ficha = Ficha.query.get(data['ficha_id'])
    if ficha:
        tareas = json.loads(ficha.completadas_json)
        tarea = data['tarea']
        if tarea in tareas: tareas.remove(tarea)
        else: tareas.append(tarea)
        ficha.completadas_json = json.dumps(tareas)
        db.session.commit()
        return jsonify({"status": "ok"})
    return jsonify({"status": "error"}), 404

# ACTUALIZAR FINANZAS
@app.route('/api/actualizar_finanzas', methods=['POST'])
def actualizar_finanzas():
    data = request.get_json()
    ficha = Ficha.query.get(data['ficha_id'])
    if ficha:
        if 'honorarios' in data:
            ficha.honorarios = int(data['honorarios'])
        if 'pagado' in data:
            ficha.pagado = bool(data['pagado'])
        if 'fecha_pago' in data:
            ficha.fecha_pago = data['fecha_pago']
            
        db.session.commit()
        return jsonify({"status": "ok"})
    return jsonify({"status": "error"}), 404

if __name__ == '__main__':
    inicializar_db()
    app.run(host="localhost", port=3000, debug=True)