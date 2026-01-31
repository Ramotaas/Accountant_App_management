const API_URL = 'http://127.0.0.1:3000/api';

// VARIABLES GLOBALES
let clienteIdPendiente = null; 
let datosGlobales = [];        

// 1. CARGAR DATOS
async function cargarDatos() {
    try {
        const res = await fetch(`${API_URL}/clientes`);
        datosGlobales = await res.json(); 
        renderizarTodo();
    } catch (error) {
        console.error("Error cargando datos:", error);
    }
}

// 2. RENDERIZADO PRINCIPAL (Aquí agregamos el saldo visual)
function renderizarTodo() {
    const contenedor = document.getElementById('contenedor-principal');
    contenedor.innerHTML = '';

    datosGlobales.forEach(cliente => {
        const colorTitulo = cliente.tipo === 'Monotributista' ? 'text-blue-700' : 'text-purple-700';
        const bgBadge = cliente.tipo === 'Monotributista' ? 'bg-blue-100' : 'bg-purple-100';

        // LÓGICA DE SALDO VISUAL
        let htmlSaldo = '';
        if (cliente.saldo_adeudado > 0) {
            // Si debe plata, rojo y negrita
            htmlSaldo = `
                <div class="flex flex-col items-end">
                    <span class="text-xs text-gray-500 font-bold uppercase">Saldo Adeudado</span>
                    <span class="text-xl font-bold text-red-600">$${cliente.saldo_adeudado.toLocaleString('es-AR')}</span>
                </div>
            `;
        } else {
            // Si está en 0, verde y mensaje amigable
            htmlSaldo = `
                <div class="flex flex-col items-end">
                    <span class="text-xs text-gray-400 font-bold uppercase">Estado</span>
                    <span class="text-lg font-bold text-green-600">Al Día ✓</span>
                </div>
            `;
        }

        const grupoHTML = document.createElement('div');
        grupoHTML.className = "bg-gray-50 p-6 rounded-xl border border-gray-300 mb-6";
        
        // Header actualizado con el saldo a la derecha
        let htmlHeader = `
            <div class="flex justify-between items-center mb-4 border-b pb-4 border-gray-200">
                <div class="flex items-center gap-4">
                    <h2 class="text-3xl font-bold ${colorTitulo}">${cliente.nombre}</h2>
                    <span class="text-xs px-2 py-1 rounded font-semibold ${bgBadge} text-gray-600 self-start mt-2">${cliente.tipo}</span>
                </div>
                
                <div class="flex items-center gap-6">
                    ${htmlSaldo} <button onclick="abrirModal(${cliente.id})" 
                            class="bg-gray-800 hover:bg-black text-white text-sm px-4 py-2 rounded shadow transition flex items-center gap-2">
                        <span>+</span> Nuevo Mes
                    </button>
                </div>
            </div>
        `;

        // Selector de meses
        let htmlSelector = '';
        if (cliente.fichas.length > 0) {
            const ultimoId = cliente.fichas[cliente.fichas.length - 1].id;
            htmlSelector = `
                <div class="mb-4 flex items-center gap-2 bg-white p-2 rounded shadow-sm w-fit border border-gray-200">
                    <label class="text-sm font-bold text-gray-500">Mes:</label>
                    <select onchange="cambiarMesVisualizado(${cliente.id}, this.value)" 
                            class="rounded px-2 py-1 text-gray-700 focus:outline-none font-medium bg-transparent cursor-pointer hover:text-blue-600">
                        ${cliente.fichas.map(f => 
                            `<option value="${f.id}" ${f.id === ultimoId ? 'selected' : ''}>${f.mes}</option>`
                        ).join('')}
                    </select>
                </div>
            `;
        } else {
            htmlSelector = `<p class="text-gray-400 italic mb-4 text-sm">No hay meses cargados. Agregá uno para empezar.</p>`;
        }

        grupoHTML.innerHTML = htmlHeader + htmlSelector + `<div id="ficha-activa-cliente-${cliente.id}"></div>`;
        contenedor.appendChild(grupoHTML);

        if (cliente.fichas.length > 0) {
            const ultimaFicha = cliente.fichas[cliente.fichas.length - 1];
            renderizarTarjetaUnica(cliente, ultimaFicha);
        }
    });
}

// 3. ACTUALIZAR FINANZAS (Modificado para recalcular el total)
async function actualizarFinanzas(fichaId, campo, valor) {
    let payload = { ficha_id: fichaId };
    payload[campo] = valor;

    // Actualizamos visualmente la tarjeta de abajo rápido
    actualizarEstadoLocalFinanzas(fichaId, campo, valor);

    try {
        await fetch(`${API_URL}/actualizar_finanzas`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload)
        });
        
        // IMPORTANTE: Recargamos todo para que se actualice el "Saldo Total" de arriba
        // (Es necesario porque el saldo depende de la suma de todas las fichas)
        cargarDatos(); 

    } catch (e) {
        console.error("Error guardando finanzas", e);
    }
}

// --- RESTO DE FUNCIONES (Igual que antes) ---

function renderizarTarjetaUnica(cliente, ficha) {
    const contenedorFicha = document.getElementById(`ficha-activa-cliente-${cliente.id}`);
    
    const tareasPosibles = cliente.tareas_posibles_ref;
    const total = tareasPosibles.length;
    const completas = ficha.completadas.length;
    const porcentaje = total === 0 ? 0 : Math.round((completas / total) * 100);
    const colorBarra = cliente.tipo === 'Monotributista' ? 'bg-blue-500' : 'bg-purple-500';
    const bordeColor = cliente.tipo === 'Monotributista' ? 'border-blue-500' : 'border-purple-500';

    const estadoPago = ficha.pagado ? 'text-green-700 bg-green-100 border-green-200' : 'text-red-700 bg-red-100 border-red-200';
    const textoPago = ficha.pagado ? 'COBRADO' : 'PENDIENTE';
    const fechaValor = ficha.fecha_pago ? ficha.fecha_pago : '';

    contenedorFicha.innerHTML = `
        <div class="bg-white rounded shadow-md p-6 border-l-4 ${bordeColor} max-w-2xl relative">
            <div class="flex justify-between items-start mb-6">
                <h3 class="font-bold text-xl text-gray-800">${ficha.mes}</h3>
                
                <div class="flex flex-col items-end gap-2 bg-gray-50 p-3 rounded border border-gray-200 shadow-sm">
                    <div class="flex items-center gap-2 mb-1">
                        <span class="text-xs font-bold text-gray-500 uppercase">Honorarios</span>
                        <div class="relative">
                            <span class="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                            <input type="number" 
                                value="${ficha.honorarios}" 
                                onchange="actualizarFinanzas(${ficha.id}, 'honorarios', this.value)"
                                class="w-24 text-right border border-gray-300 rounded pl-4 pr-1 py-1 text-sm focus:outline-none focus:border-blue-500 font-mono">
                        </div>
                    </div>

                    <div class="flex items-center gap-2 w-full">
                        <button onclick="actualizarFinanzas(${ficha.id}, 'pagado', ${!ficha.pagado})"
                                class="flex-1 text-xs font-bold px-3 py-1.5 rounded border ${estadoPago} transition-colors uppercase tracking-wide hover:opacity-80">
                            ${textoPago}
                        </button>
                        
                        <input type="date" 
                               value="${fechaValor}"
                               onchange="actualizarFinanzas(${ficha.id}, 'fecha_pago', this.value)"
                               class="text-xs border border-gray-300 rounded p-1 text-gray-600 focus:outline-none focus:border-blue-500 ${ficha.pagado ? 'opacity-100' : 'opacity-50'}">
                    </div>
                </div>
            </div>
            
            <ul class="space-y-3 mb-6">
                ${generarCheckboxes(ficha, tareasPosibles)}
            </ul>

            <div class="pt-4 border-t border-gray-100">
                <div class="flex justify-between mb-1">
                    <span class="text-xs font-semibold text-gray-500 uppercase">Progreso</span>
                    <span class="text-sm font-bold text-gray-700">${porcentaje}%</span>
                </div>
                <div class="w-full bg-gray-200 rounded-full h-3">
                    <div class="${colorBarra} h-3 rounded-full transition-all duration-500" style="width: ${porcentaje}%"></div>
                </div>
            </div>
        </div>
    `;
}

function actualizarEstadoLocalFinanzas(fichaId, campo, valor) {
    for (let c of datosGlobales) {
        const ficha = c.fichas.find(f => f.id === fichaId);
        if (ficha) {
            if (campo === 'honorarios') ficha.honorarios = parseInt(valor);
            if (campo === 'pagado') ficha.pagado = valor;
            if (campo === 'fecha_pago') ficha.fecha_pago = valor; 
            break;
        }
    }
}

function cambiarMesVisualizado(clienteId, fichaIdStr) {
    const fichaId = parseInt(fichaIdStr);
    const cliente = datosGlobales.find(c => c.id === clienteId);
    if (cliente) {
        const ficha = cliente.fichas.find(f => f.id === fichaId);
        if (ficha) {
            renderizarTarjetaUnica(cliente, ficha);
        }
    }
}

function generarCheckboxes(ficha, tareasPosibles) {
    return tareasPosibles.map(tarea => {
        const checked = ficha.completadas.includes(tarea) ? 'checked' : '';
        return `
            <li class="flex items-center hover:bg-gray-50 p-1 rounded">
                <input type="checkbox" ${checked} 
                       onchange="toggleTarea(${ficha.id}, '${tarea}')"
                       class="w-5 h-5 rounded cursor-pointer text-blue-600 border-gray-300 focus:ring-blue-500">
                <span class="ml-3 text-gray-700">${tarea}</span>
            </li>
        `;
    }).join('');
}

function abrirModal(clienteId) {
    clienteIdPendiente = clienteId;
    const modal = document.getElementById('modal-mes');
    const anioActual = new Date().getFullYear().toString();
    const selectAnio = document.getElementById('selectAnioModal');
    if(selectAnio.querySelector(`option[value="${anioActual}"]`)) {
        selectAnio.value = anioActual;
    }
    modal.classList.remove('hidden');
}

function cerrarModal() {
    document.getElementById('modal-mes').classList.add('hidden');
    clienteIdPendiente = null;
}

async function confirmarMes() {
    const mesSeleccionado = document.getElementById('selectMesModal').value;
    const anioSeleccionado = document.getElementById('selectAnioModal').value;
    const mesFinal = `${mesSeleccionado} ${anioSeleccionado}`;

    if (!clienteIdPendiente) return;

    await fetch(`${API_URL}/agregar_ficha`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
            cliente_id: clienteIdPendiente, 
            mes: mesFinal 
        })
    });

    cerrarModal();
    cargarDatos(); 
}

async function agregarClienteNuevo() {
    const nombre = document.getElementById('inputNombre').value;
    const tipo = document.getElementById('selectTipo').value;
    if(!nombre) return;

    await fetch(`${API_URL}/crear_cliente`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({nombre, tipo})
    });
    document.getElementById('inputNombre').value = '';
    cargarDatos();
}

async function toggleTarea(fichaId, tarea) {
    await fetch(`${API_URL}/toggle_tarea`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ficha_id: fichaId, tarea: tarea})
    });
    // Solo actualizamos el estado local (sin recargar todo para que sea suave)
    for (let c of datosGlobales) {
        const ficha = c.fichas.find(f => f.id === fichaId);
        if (ficha) {
            if (ficha.completadas.includes(tarea)) {
                ficha.completadas = ficha.completadas.filter(t => t !== tarea);
            } else {
                ficha.completadas.push(tarea);
            }
            renderizarTarjetaUnica(c, ficha);
            break;
        }
    }
}

cargarDatos();