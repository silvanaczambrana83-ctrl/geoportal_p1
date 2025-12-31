// ========================================
// CONFIGURACIÓN
// ========================================
const SUPABASE_URL = 'https://fpcapydgnrnkskinlbpo.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZwY2FweWRnbnJua3NraW5sYnBvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU3NjYyNDYsImV4cCI6MjA4MTM0MjI0Nn0.QtCGpyGaFI9U6493l8J1SrhOdrBZWMCsffPl68nyRow';

const LAYERS_CONFIG = [
    { nombre: '_salud_wgs84', nombreVisible: 'Salud', tipo: 'POINT', color: '#10b981', emoji: '🏥', visible: true },
    { nombre: 'agua_potable', nombreVisible: 'Agua Potable', tipo: 'MULTIPOLYGON', color: '#3b82f6', emoji: '💧', visible: true },
    { nombre: 'alcantarillado', nombreVisible: 'Alcantarillado', tipo: 'MULTILINESTRING', color: '#ef4444', emoji: '🚰', visible: false, minZoom: 16 },
    { nombre: 'barrios', nombreVisible: 'Barrios', tipo: 'MULTIPOLYGON', color: '#a78bfa', emoji: '🏘️', visible: true },
    { nombre: 'bomberos_wgs84', nombreVisible: 'Bomberos', tipo: 'POINT', color: '#f59e0b', emoji: '🚒', visible: true },
    { nombre: 'policia_wgs84', nombreVisible: 'Policía', tipo: 'POINT', color: '#dc2626', emoji: '👮', visible: true },
    { nombre: 'reportes_ciudadanos', nombreVisible: 'Reportes', tipo: 'POINT', color: '#ec4899', emoji: '📝', visible: true }
];

// ========================================
// VARIABLES GLOBALES
// ========================================
let map;
let loadedLayers = {};
let barriosData = [];
let selectedBarrioLayer = null;
let clickMarker = null;
let selectingLocation = false;
let locationMarker = null;
let selectedLocation = null;
let reportesLayer = null;
let searchTimeout = null;

// ========================================
// INICIALIZACIÓN
// ========================================
document.addEventListener('DOMContentLoaded', () => {
    initMap();
    setupEventListeners();
});

function initMap() {
    showLoading(true);
    
    map = L.map('map', {
        zoomControl: false
    }).setView([-3.99, -79.20], 13);
    
    // Control de zoom
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    
    // MAPAS BASE
    const baseMaps = {
        "OpenStreetMap": L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap',
            maxZoom: 19
        }),
        "Google Satélite": L.tileLayer('http://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
            maxZoom: 20,
            subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
            attribution: '© Google'
        }),
        "Google Híbrido": L.tileLayer('http://{s}.google.com/vt/lyrs=s,h&x={x}&y={y}&z={z}', {
            maxZoom: 20,
            subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
            attribution: '© Google'
        }),
        "Google Terreno": L.tileLayer('http://{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}', {
            maxZoom: 20,
            subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
            attribution: '© Google'
        }),
        "Google Streets": L.tileLayer('http://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
            maxZoom: 20,
            subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
            attribution: '© Google'
        }),
        "Esri Satélite": L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: '© Esri',
            maxZoom: 19
        }),
        "CartoDB Dark": L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '© OpenStreetMap, © CartoDB',
            maxZoom: 19
        }),
        "CartoDB Light": L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
            attribution: '© OpenStreetMap, © CartoDB',
            maxZoom: 19
        })
    };
    
    // Añadir mapa por defecto
    baseMaps["OpenStreetMap"].addTo(map);
    
    // Control de capas base personalizado
    createBaseMapControl(baseMaps);
    
    map.on('zoomend', handleZoomChange);
    map.on('click', handleMapClick);
    
    loadAllLayers();
}

// Control personalizado de mapas base
function createBaseMapControl(baseMaps) {
    const controlDiv = L.DomUtil.create('div', 'basemap-control collapsed');
    controlDiv.id = 'basemapControl';
    controlDiv.style.cssText = `
        position: absolute;
        top: 90px;
        right: 100px;
        z-index: 1000;
        background: white;
        border-radius: 10px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.2);
        border: 2px solid #fed7aa;
        transition: all 0.3s ease;
        overflow: hidden;
    `;
    
    const header = document.createElement('div');
    header.style.cssText = `
        padding: 12px 15px;
        background: linear-gradient(135deg, #fed7aa 0%, #fef3c7 100%);
        border-bottom: 2px solid #c2410c;
        display: flex;
        align-items: center;
        justify-content: space-between;
        cursor: pointer;
    `;
    
    const title = document.createElement('div');
    title.style.cssText = `
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 700;
        color: #9a3412;
    `;
    title.innerHTML = '<i class="fas fa-map" style="color: #c2410c;"></i><span id="basemapTitle">Mapa Base</span>';
    
    const toggleBtn = document.createElement('button');
    toggleBtn.style.cssText = `
        background: white;
        border: 2px solid #fed7aa;
        border-radius: 6px;
        width: 28px;
        height: 28px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        color: #c2410c;
        transition: all 0.2s;
    `;
    toggleBtn.innerHTML = '<i class="fas fa-chevron-down" id="basemapIcon"></i>';
    
    header.appendChild(title);
    header.appendChild(toggleBtn);
    controlDiv.appendChild(header);
    
    const content = document.createElement('div');
    content.id = 'basemapContent';
    content.style.cssText = `
        padding: 12px;
        max-height: 0;
        overflow: hidden;
        transition: max-height 0.3s ease;
    `;
    
    let currentLayer = baseMaps["OpenStreetMap"];
    
    Object.keys(baseMaps).forEach(name => {
        const label = document.createElement('label');
        label.style.cssText = `
            display: flex;
            align-items: center;
            padding: 8px;
            cursor: pointer;
            border-radius: 6px;
            transition: all 0.2s;
            font-size: 13px;
            margin-bottom: 4px;
        `;
        
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'basemap';
        radio.value = name;
        radio.checked = name === "OpenStreetMap";
        radio.style.cssText = `
            margin-right: 8px;
            accent-color: #c2410c;
            cursor: pointer;
        `;
        
        const text = document.createElement('span');
        text.textContent = name;
        text.style.cssText = `
            color: #44403c;
            font-weight: 500;
        `;
        
        radio.onchange = () => {
            map.removeLayer(currentLayer);
            currentLayer = baseMaps[name];
            currentLayer.addTo(map);
        };
        
        label.onmouseover = () => {
            label.style.background = 'linear-gradient(to right, #fed7aa 0%, #fef3c7 100%)';
        };
        label.onmouseout = () => {
            label.style.background = 'transparent';
        };
        
        label.appendChild(radio);
        label.appendChild(text);
        content.appendChild(label);
    });
    
    controlDiv.appendChild(content);
    
    // Toggle functionality
    let isExpanded = false;
    header.onclick = () => {
        isExpanded = !isExpanded;
        if (isExpanded) {
            content.style.maxHeight = '400px';
            toggleBtn.innerHTML = '<i class="fas fa-chevron-up"></i>';
            document.getElementById('basemapTitle').style.display = 'inline';
        } else {
            content.style.maxHeight = '0';
            toggleBtn.innerHTML = '<i class="fas fa-chevron-down"></i>';
        }
    };
    
    toggleBtn.onmouseover = () => {
        toggleBtn.style.background = '#fed7aa';
    };
    toggleBtn.onmouseout = () => {
        toggleBtn.style.background = 'white';
    };
    
    // Prevenir que los clics en el control afecten al mapa
    L.DomEvent.disableClickPropagation(controlDiv);
    L.DomEvent.disableScrollPropagation(controlDiv);
    
    document.body.appendChild(controlDiv);
}

function setupEventListeners() {
    // Búsqueda
    document.getElementById('searchInput').addEventListener('input', handleSearch);
    
    // Formulario de reportes
    document.getElementById('btnOpenReport').addEventListener('click', openReportForm);
    document.getElementById('formReporte').addEventListener('submit', submitReport);
    
    // Botones del header
    document.getElementById('btnStats').addEventListener('click', showStats);
    document.getElementById('btnHelp').addEventListener('click', showHelp);
    
    // Cerrar modal al hacer clic fuera
    document.querySelector('.modal-overlay')?.addEventListener('click', closeReportForm);
}

// ========================================
// CARGA DE CAPAS
// ========================================
async function loadAllLayers() {
    const container = document.getElementById('layersContainer');
    
    for (const config of LAYERS_CONFIG) {
        if (config.nombre !== 'reportes_ciudadanos') {
            await loadLayer(config);
        }
        createLayerControl(config);
    }
    
    await loadReportes();
    fitMapToLayers();
    showLoading(false);
}

async function loadLayer(config) {
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/${config.nombre}?select=*&limit=4000`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        if (!response.ok) return;
        const data = await response.json();
        
        const features = data.map(row => {
            const properties = { ...row };
            let geometry = null;
            
            if (row.geom?.coordinates) {
                geometry = row.geom;
            } else if (typeof row.geom === 'string') {
                try { geometry = JSON.parse(row.geom); } catch(e) {}
            }
            
            delete properties.geom;
            return { type: 'Feature', geometry, properties };
        }).filter(f => f.geometry);
        
        if (config.nombre === 'barrios') {
            barriosData = features;
        }
        
        const layer = L.geoJSON(features, {
            pointToLayer: (f, latlng) => L.circleMarker(latlng, {
                radius: 7,
                fillColor: config.color,
                color: '#fff',
                weight: 2,
                opacity: 1,
                fillOpacity: 0.85
            }),
            style: () => {
                if (config.tipo === 'MULTILINESTRING') {
                    return { color: config.color, weight: 3, opacity: 0.9 };
                }
                if (config.tipo === 'MULTIPOLYGON') {
                    return {
                        fillColor: config.color,
                        color: config.color,
                        weight: 2,
                        opacity: 0.6,
                        fillOpacity: 0.2
                    };
                }
            },
            onEachFeature: (feature, layer) => {
                layer.bindPopup(createPopupContent(config.nombreVisible, feature.properties));
            }
        });
        
        loadedLayers[config.nombre] = { layer, config };
        
        if (config.visible && !config.minZoom) {
            layer.addTo(map);
        }
        
    } catch (error) {
        console.error(`Error cargando ${config.nombre}:`, error);
    }
}

function createLayerControl(config) {
    const container = document.getElementById('layersContainer');
    const div = document.createElement('div');
    div.className = 'layer-item';
    
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = `layer_${config.nombre}`;
    checkbox.checked = config.visible;
    
    if (config.nombre === 'reportes_ciudadanos') {
        checkbox.onchange = () => {
            if (checkbox.checked) {
                if (reportesLayer) reportesLayer.addTo(map);
            } else {
                if (reportesLayer) map.removeLayer(reportesLayer);
            }
        };
    } else {
        checkbox.onchange = () => toggleLayer(config.nombre);
    }
    
    const label = document.createElement('label');
    label.htmlFor = `layer_${config.nombre}`;
    label.textContent = `${config.emoji} ${config.nombreVisible}`;
    
    div.appendChild(checkbox);
    div.appendChild(label);
    container.appendChild(div);
}

function toggleLayer(nombre) {
    const checkbox = document.getElementById(`layer_${nombre}`);
    const layerObj = loadedLayers[nombre];
    if (!layerObj) return;
    
    if (checkbox.checked) {
        if (!layerObj.config.minZoom || map.getZoom() >= layerObj.config.minZoom) {
            layerObj.layer.addTo(map);
        }
    } else {
        map.removeLayer(layerObj.layer);
    }
}

function handleZoomChange() {
    const zoom = map.getZoom();
    
    for (const [nombre, layerObj] of Object.entries(loadedLayers)) {
        const checkbox = document.getElementById(`layer_${nombre}`);
        
        if (layerObj.config.minZoom) {
            if (zoom >= layerObj.config.minZoom) {
                checkbox.disabled = false;
                if (checkbox.checked) {
                    layerObj.layer.addTo(map);
                }
            } else {
                checkbox.disabled = true;
                map.removeLayer(layerObj.layer);
            }
        }
    }
}

function fitMapToLayers() {
    let bounds = null;
    
    for (const [nombre, layerObj] of Object.entries(loadedLayers)) {
        if (layerObj.config.visible && !layerObj.config.minZoom) {
            try {
                const b = layerObj.layer.getBounds();
                if (b.isValid()) {
                    bounds = bounds ? bounds.extend(b) : b;
                }
            } catch(e) {}
        }
    }
    
    if (bounds) {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
    }
}

function createPopupContent(layerName, props) {
    let content = `<div style="font-family: Inter, sans-serif;"><strong style="color: #7c3aed; font-size: 14px; display: block; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 2px solid #ddd6fe;">${layerName}</strong>`;
    content += '<div style="font-size: 12px;">';
    
    const keys = Object.keys(props).filter(k => k !== 'geom').slice(0, 5);
    for (const key of keys) {
        let value = props[key];
        if (value === null || value === undefined) value = '-';
        else if (typeof value === 'object') value = JSON.stringify(value);
        content += `<div style="margin: 4px 0;"><strong>${key}:</strong> ${value}</div>`;
    }
    
    content += '</div></div>';
    return content;
}

// ========================================
// BÚSQUEDA DE BARRIOS
// ========================================
function handleSearch(e) {
    clearTimeout(searchTimeout);
    const query = e.target.value.trim();
    
    const loader = document.getElementById('searchLoader');
    const results = document.getElementById('searchResults');
    
    if (query.length < 2) {
        results.style.display = 'none';
        loader.style.display = 'none';
        return;
    }
    
    loader.style.display = 'block';
    
    searchTimeout = setTimeout(() => {
        searchBarrios(query);
        loader.style.display = 'none';
    }, 300);
}

function searchBarrios(query) {
    const matches = barriosData.filter(b => 
        b.properties.BARRIO && 
        b.properties.BARRIO.toUpperCase().includes(query.toUpperCase())
    ).slice(0, 10);
    
    const container = document.getElementById('searchResults');
    
    if (matches.length === 0) {
        container.innerHTML = '<div style="padding: 16px; text-align: center; color: #71717a;">No se encontraron barrios</div>';
        container.style.display = 'block';
        return;
    }
    
    container.innerHTML = '';
    container.style.display = 'block';
    
    matches.forEach(barrio => {
        const item = document.createElement('div');
        item.className = 'search-item';
        item.textContent = barrio.properties.BARRIO;
        item.onclick = () => selectBarrio(barrio);
        container.appendChild(item);
    });
}

async function selectBarrio(barrio) {
    document.getElementById('searchResults').style.display = 'none';
    document.getElementById('searchInput').value = barrio.properties.BARRIO;
    
    if (selectedBarrioLayer) {
        map.removeLayer(selectedBarrioLayer);
    }
    
    selectedBarrioLayer = L.geoJSON(barrio, {
        style: {
            fillColor: '#fbbf24',
            color: '#f59e0b',
            weight: 3,
            opacity: 1,
            fillOpacity: 0.4
        }
    }).addTo(map);
    
    map.fitBounds(selectedBarrioLayer.getBounds(), { padding: [50, 50] });
    await analyzeBarrio(barrio.properties.BARRIO);
}

async function analyzeBarrio(nombre) {
    const infoDiv = document.getElementById('infrastructureInfo');
    infoDiv.style.display = 'block';
    document.getElementById('barrioName').textContent = nombre;
    
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/analizar_barrio`, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ nombre_barrio: nombre })
        });
        
        const data = await response.json();
        if (data.error) throw new Error(data.message);
        
        document.getElementById('alcValue').textContent = data.alcantarillado.longitud_metros.toFixed(2) + ' m';
        
        document.getElementById('bombStatus').innerHTML = data.bomberos.disponible 
            ? `<span class="status-badge status-disponible"><i class="fas fa-check"></i> (${data.bomberos.cantidad})</span>`
            : `<span class="status-badge status-no-disponible"><i class="fas fa-times"></i> (0)</span>`;
        
        document.getElementById('polStatus').innerHTML = data.policia.disponible
            ? `<span class="status-badge status-disponible"><i class="fas fa-check"></i> (${data.policia.cantidad})</span>`
            : `<span class="status-badge status-no-disponible"><i class="fas fa-times"></i> (0)</span>`;
        
        document.getElementById('saludStatus').innerHTML = data.salud.disponible
            ? `<span class="status-badge status-disponible"><i class="fas fa-check"></i> (${data.salud.cantidad})</span>`
            : `<span class="status-badge status-no-disponible"><i class="fas fa-times"></i> (0)</span>`;
        
    } catch (error) {
        console.error('Error:', error);
    }
}

// ========================================
// REPORTES
// ========================================
async function loadReportes() {
    try {
        const response = await fetch(
            `${SUPABASE_URL}/rest/v1/reportes_ciudadanos?select=*&order=fecha_reporte.desc&limit=1000`,
            {
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Authorization': `Bearer ${SUPABASE_KEY}`
                }
            }
        );
        
        if (!response.ok) return;
        const data = await response.json();
        
        if (reportesLayer) map.removeLayer(reportesLayer);
        
        const features = data.map(r => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
            properties: r
        }));
        
        reportesLayer = L.geoJSON(features, {
            pointToLayer: (f, latlng) => {
                const colors = {
                    pendiente: '#fbbf24',
                    en_proceso: '#3b82f6',
                    resuelto: '#10b981',
                    rechazado: '#ef4444'
                };
                return L.circleMarker(latlng, {
                    radius: 9,
                    fillColor: colors[f.properties.estado] || '#6c757d',
                    color: '#fff',
                    weight: 3,
                    opacity: 1,
                    fillOpacity: 0.9
                });
            },
            onEachFeature: (f, layer) => {
                const p = f.properties;
                const tipos = {
                    alumbrado_publico: 'Alumbrado Público',
                    baches: 'Baches',
                    basura: 'Basura',
                    agua_potable: 'Agua Potable',
                    alcantarillado: 'Alcantarillado',
                    seguridad: 'Seguridad',
                    areas_verdes: 'Áreas Verdes',
                    señalizacion: 'Señalización',
                    otro: 'Otro'
                };
                layer.bindPopup(`
                    <div style="font-family: Inter, sans-serif; min-width: 200px;">
                        <strong style="color: #7c3aed; font-size: 14px; display: block; margin-bottom: 8px;">${tipos[p.tipo_requerimiento] || p.tipo_requerimiento}</strong>
                        <div style="font-size: 12px; color: #52525b;">
                            <div style="margin: 4px 0;"><strong>Nombre:</strong> ${p.nombre}</div>
                            <div style="margin: 4px 0;"><strong>Descripción:</strong> ${p.comentarios}</div>
                            <div style="margin: 4px 0;"><strong>Fecha:</strong> ${new Date(p.fecha_reporte).toLocaleDateString('es-ES')}</div>
                            <div style="margin-top: 8px; padding: 4px 8px; background: ${p.estado === 'resuelto' ? '#d1fae5' : '#fee2e2'}; border-radius: 4px; display: inline-block; font-weight: 600; font-size: 11px;">
                                ${p.estado.toUpperCase()}
                            </div>
                        </div>
                    </div>
                `);
            }
        }).addTo(map);
        
        console.log(`Reportes cargados: ${features.length}`);
    } catch (error) {
        console.error('Error cargando reportes:', error);
    }
}

function openReportForm() {
    document.getElementById('reportModal').style.display = 'flex';
    document.getElementById('formReporte').reset();
    selectedLocation = null;
    updateLocationDisplay();
}

function closeReportForm() {
    document.getElementById('reportModal').style.display = 'none';
    selectingLocation = false;
    document.getElementById('locationInstruction').style.display = 'none';
    if (locationMarker) {
        map.removeLayer(locationMarker);
        locationMarker = null;
    }
}

function getMyLocation() {
    if (!navigator.geolocation) {
        showFormMessage('Geolocalización no soportada', 'error');
        return;
    }
    
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            selectedLocation = {
                lat: pos.coords.latitude,
                lng: pos.coords.longitude
            };
            
            if (locationMarker) map.removeLayer(locationMarker);
            
            locationMarker = L.circleMarker([selectedLocation.lat, selectedLocation.lng], {
                radius: 12,
                fillColor: '#10b981',
                color: '#fff',
                weight: 4,
                opacity: 1,
                fillOpacity: 1
            }).addTo(map);
            
            map.setView([selectedLocation.lat, selectedLocation.lng], 16);
            updateLocationDisplay();
        },
        (error) => {
            showFormMessage('Error al obtener ubicación: ' + error.message, 'error');
        }
    );
}

function selectOnMap() {
    selectingLocation = !selectingLocation;
    
    if (selectingLocation) {
        document.getElementById('locationInstruction').style.display = 'flex';
        document.getElementById('reportModal').style.display = 'none';
    } else {
        document.getElementById('locationInstruction').style.display = 'none';
        document.getElementById('reportModal').style.display = 'flex';
    }
}

function updateLocationDisplay() {
    const display = document.getElementById('locationDisplay');
    const text = document.getElementById('locationText');
    
    if (selectedLocation) {
        text.textContent = `Lat: ${selectedLocation.lat.toFixed(6)}, Lng: ${selectedLocation.lng.toFixed(6)}`;
        display.classList.add('active');
        document.getElementById('lat').value = selectedLocation.lat;
        document.getElementById('lng').value = selectedLocation.lng;
    } else {
        text.textContent = 'No seleccionada';
        display.classList.remove('active');
    }
}

async function submitReport(e) {
    e.preventDefault();
    
    if (!selectedLocation) {
        showFormMessage('Por favor selecciona una ubicación', 'error');
        return;
    }
    
    const submitBtn = document.getElementById('btnSubmitReport');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enviando...';
    
    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/crear_reporte`, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                p_nombre: document.getElementById('nombre').value,
                p_tipo_requerimiento: document.getElementById('tipo').value,
                p_comentarios: document.getElementById('descripcion').value,
                p_lat: selectedLocation.lat,
                p_lng: selectedLocation.lng,
                p_email: document.getElementById('email').value || null,
                p_telefono: document.getElementById('telefono').value || null,
                p_direccion: null
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showFormMessage('✓ Reporte creado exitosamente', 'success');
            setTimeout(() => {
                closeReportForm();
                loadReportes();
                document.getElementById('formReporte').reset();
                selectedLocation = null;
                if (locationMarker) {
                    map.removeLayer(locationMarker);
                    locationMarker = null;
                }
            }, 2000);
        } else {
            showFormMessage('Error: ' + (result.error || 'No se pudo crear el reporte'), 'error');
        }
    } catch (error) {
        showFormMessage('Error al enviar el reporte', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Enviar Reporte';
    }
}

function showFormMessage(message, type) {
    const msgDiv = document.getElementById('formMessage');
    msgDiv.className = 'form-message ' + type;
    msgDiv.textContent = message;
    msgDiv.style.display = 'block';
    
    setTimeout(() => {
        msgDiv.style.display = 'none';
    }, 5000);
}

// ========================================
// EVENTOS DEL MAPA
// ========================================
function handleMapClick(e) {
    if (selectingLocation) {
        selectedLocation = {
            lat: e.latlng.lat,
            lng: e.latlng.lng
        };
        
        if (locationMarker) map.removeLayer(locationMarker);
        
        locationMarker = L.circleMarker(e.latlng, {
            radius: 12,
            fillColor: '#7c3aed',
            color: '#fff',
            weight: 4,
            opacity: 1,
            fillOpacity: 1
        }).addTo(map);
        
        selectingLocation = false;
        document.getElementById('locationInstruction').style.display = 'none';
        document.getElementById('reportModal').style.display = 'flex';
        updateLocationDisplay();
        return;
    }
    
    // Calcular distancias
    if (clickMarker) map.removeLayer(clickMarker);
    
    clickMarker = L.circleMarker(e.latlng, {
        radius: 10,
        fillColor: '#ec4899',
        color: '#fff',
        weight: 3,
        opacity: 1,
        fillOpacity: 1
    }).addTo(map);
    
    calculateDistances(e.latlng);
}

function calculateDistances(point) {
    const distances = {};
    
    function getDistance(lat1, lon1, lat2, lon2) {
        const R = 6371000;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                 Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                 Math.sin(dLon/2) * Math.sin(dLon/2);
        return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    }
    
    ['bomberos_wgs84', 'policia_wgs84', '_salud_wgs84'].forEach(name => {
        const layer = loadedLayers[name];
        if (!layer) return;
        
        let minDist = Infinity;
        layer.layer.eachLayer(l => {
            if (l.getLatLng) {
                const d = getDistance(point.lat, point.lng, l.getLatLng().lat, l.getLatLng().lng);
                if (d < minDist) minDist = d;
            }
        });
        
        if (minDist !== Infinity) {
            const tipo = name.replace('_wgs84', '').replace('_', '');
            distances[tipo] = minDist;
        }
    });
    
    displayDistances(distances);
}

function displayDistances(dist) {
    const panel = document.getElementById('distancePanel');
    const content = document.getElementById('distanceContent');
    
    let html = '';
    
    const icons = {
        bomberos: 'fa-fire-extinguisher',
        policia: 'fa-shield-alt',
        salud: 'fa-hospital'
    };
    
    const labels = {
        bomberos: 'Bomberos',
        policia: 'Policía',
        salud: 'Salud'
    };
    
    Object.keys(dist).forEach(key => {
        if (dist[key]) {
            html += `
                <div class="distance-item">
                    <div class="distance-label">
                        <i class="fas ${icons[key]}"></i>
                        <span>${labels[key]}</span>
                    </div>
                    <div class="distance-value">${formatDistance(dist[key])}</div>
                </div>
            `;
        }
    });
    
    content.innerHTML = html || '<div style="padding: 16px; text-align: center; color: #71717a;">No hay servicios cercanos</div>';
    panel.style.display = 'block';
}

function formatDistance(meters) {
    if (meters < 1000) {
        return `${Math.round(meters)} m`;
    }
    return `${(meters / 1000).toFixed(2)} km`;
}

function closeDistancePanel() {
    document.getElementById('distancePanel').style.display = 'none';
    if (clickMarker) {
        map.removeLayer(clickMarker);
        clickMarker = null;
    }
}

// ========================================
// UTILIDADES
// ========================================
function togglePanel(panelId) {
    const panel = document.getElementById(panelId);
    const icon = document.getElementById(panelId + 'Icon');
    
    panel.classList.toggle('collapsed');
    
    if (panel.classList.contains('collapsed')) {
        // Panel colapsado - mostrar icono para expandir
        if (panelId === 'searchPanel') {
            icon.className = 'fas fa-chevron-right';
        } else if (panelId === 'layersPanel') {
            icon.className = 'fas fa-chevron-left';
        }
    } else {
        // Panel expandido - mostrar icono para colapsar
        if (panelId === 'searchPanel') {
            icon.className = 'fas fa-chevron-left';
        } else if (panelId === 'layersPanel') {
            icon.className = 'fas fa-chevron-right';
        }
    }
}

function showStats() {
    // Contar reportes por estado
    let stats = {
        total: 0,
        pendiente: 0,
        en_proceso: 0,
        resuelto: 0,
        rechazado: 0
    };
    
    if (reportesLayer) {
        reportesLayer.eachLayer(layer => {
            stats.total++;
            const estado = layer.feature.properties.estado;
            if (stats[estado] !== undefined) {
                stats[estado]++;
            }
        });
    }
    
    const mensaje = `
📊 ESTADÍSTICAS DEL SISTEMA

Total de Reportes: ${stats.total}

Por Estado:
⏳ Pendientes: ${stats.pendiente}
🔄 En Proceso: ${stats.en_proceso}
✅ Resueltos: ${stats.resuelto}
❌ Rechazados: ${stats.rechazado}

Capas Activas: ${Object.keys(loadedLayers).length}
Barrios Cargados: ${barriosData.length}
    `;
    
    alert(mensaje);
}

function showHelp() {
    const mensaje = `
🗺️ AYUDA - GEOPORTAL LOJA

📍 CAPAS DEL MAPA:
• Usa el panel derecho para activar/desactivar capas
• Click en iconos del mapa para ver información

🔍 BÚSQUEDA:
• Escribe el nombre del barrio en el panel izquierdo
• Click en resultado para ver análisis de infraestructura

📝 CREAR REPORTE:
• Click en botón "Crear Reporte"
• Selecciona ubicación con GPS o en el mapa
• Completa formulario y envía

📏 MEDIR DISTANCIAS:
• Click en cualquier punto del mapa
• Se mostrarán distancias a servicios más cercanos

🗺️ CAMBIAR MAPA BASE:
• Usa el control "Mapa Base" en la parte superior
• Elige entre 8 opciones diferentes

💡 TIPS:
• Los paneles se pueden colapsar haciendo click en el título
• Zoom mínimo 16 para ver alcantarillado
• Reportes tienen colores según estado
    `;
    
    alert(mensaje);
}

function showLoading(show) {
    document.getElementById('loadingOverlay').style.display = show ? 'flex' : 'none';
}
