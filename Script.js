/* =========================================================
   MARPU IMPRENTA — LÓGICA INTERACTIVA PRINCIPAL
   ========================================================= */
(() => {
    'use strict';

    const WHATSAPP_NUMBER = '51972687772';
    // Endpoint del proxy seguro de IA:
    // - En Vercel o servidor local (dev_server.py): dejar '/api/chat'
    // - En GitHub Pages externo: puedes cambiarlo por 'https://tu-proyecto.vercel.app/api/chat'
    const AI_PROXY_URL = '/api/chat';
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Año dinámico en footer
    const yearEl = document.getElementById('current-year');
    if (yearEl) {
        yearEl.textContent = String(new Date().getFullYear());
    }

    // =========================================================
    // 1. UTILIDADES: TOAST Y WHATSAPP
    // =========================================================
    const toastEl = document.getElementById('toast');
    let toastTimer = null;

    function mostrarToast(texto) {
        if (!toastEl) return;
        toastEl.textContent = texto;
        toastEl.classList.add('visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toastEl.classList.remove('visible');
        }, 2800);
    }

    function abrirWhatsApp(mensaje) {
        const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(mensaje)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    }

    // =========================================================
    // 2. HEADER, SCROLL-SPY, VOLVER ARRIBA Y MENÚ MÓVIL
    // =========================================================
    const header = document.getElementById('header');
    const backToTopBtn = document.getElementById('back-to-top');
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');

    function actualizarEstadoScroll() {
        const y = window.scrollY;
        if (header) {
            header.classList.toggle('scrolled', y > 24);
        }
        if (backToTopBtn) {
            backToTopBtn.classList.toggle('visible', y > 520);
        }
    }

    window.addEventListener('scroll', actualizarEstadoScroll, { passive: true });
    actualizarEstadoScroll();

    if (backToTopBtn) {
        backToTopBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        });
    }

    function cerrarMenuMovil() {
        if (!mobileMenu || !mobileMenuBtn) return;
        mobileMenu.classList.remove('active');
        mobileMenuBtn.classList.remove('is-open');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
    }

    if (mobileMenuBtn && mobileMenu) {
        mobileMenuBtn.addEventListener('click', () => {
            const abierto = mobileMenu.classList.toggle('active');
            mobileMenuBtn.classList.toggle('is-open', abierto);
            mobileMenuBtn.setAttribute('aria-expanded', String(abierto));
        });

        mobileMenu.querySelectorAll('a, button').forEach((item) => {
            item.addEventListener('click', cerrarMenuMovil);
        });

        document.addEventListener('click', (e) => {
            if (
                mobileMenu.classList.contains('active') &&
                !mobileMenu.contains(e.target) &&
                !mobileMenuBtn.contains(e.target)
            ) {
                cerrarMenuMovil();
            }
        });
    }

    // Scroll-spy de secciones en navegación desktop
    const navLinks = Array.from(document.querySelectorAll('.nav-desktop .nav-link'));
    const trackedSections = navLinks
        .map((link) => {
            const id = link.getAttribute('href');
            return id && id.startsWith('#') ? document.querySelector(id) : null;
        })
        .filter(Boolean);

    if ('IntersectionObserver' in window && trackedSections.length > 0) {
        const spyObserver = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    const activeId = `#${entry.target.id}`;
                    navLinks.forEach((link) => {
                        link.classList.toggle('active', link.getAttribute('href') === activeId);
                    });
                });
            },
            { rootMargin: '-35% 0px -55% 0px', threshold: 0 }
        );
        trackedSections.forEach((sec) => spyObserver.observe(sec));
    }

    // Animación de aparición al hacer scroll
    const revealEls = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window && !prefersReducedMotion) {
        const revealObserver = new IntersectionObserver(
            (entries, obs) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add('active');
                    obs.unobserve(entry.target);
                });
            },
            { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
        );
        revealEls.forEach((el) => revealObserver.observe(el));
    } else {
        revealEls.forEach((el) => el.classList.add('active'));
    }

    // =========================================================
    // 3. ESTADO DE HORARIO EN VIVO (CHICLAYO UTC-5)
    // =========================================================
    function actualizarEstadoHorario() {
        const statusEl = document.getElementById('open-status');
        if (!statusEl) return;

        try {
            const formatter = new Intl.DateTimeFormat('en-US', {
                timeZone: 'America/Lima',
                weekday: 'short',
                hour: 'numeric',
                minute: 'numeric',
                hour12: false
            });
            const parts = formatter.formatToParts(new Date());
            const map = {};
            parts.forEach((p) => { map[p.type] = p.value; });

            const day = map.weekday; // Sun, Mon, Tue, Wed, Thu, Fri, Sat
            const hour = parseInt(map.hour, 10) % 24;
            const minute = parseInt(map.minute, 10);
            const totalMin = hour * 60 + minute;

            // Lun - Sáb: 09:00 (540) a 19:00 (1140)
            const esDiaLaboral = day !== 'Sun';
            const estaAbierto = esDiaLaboral && totalMin >= 540 && totalMin < 1140;

            if (estaAbierto) {
                statusEl.textContent = totalMin >= 1110 ? 'Cierra pronto' : 'Abierto ahora';
                statusEl.className = 'open-status is-open';
            } else {
                statusEl.textContent = 'Cerrado ahora';
                statusEl.className = 'open-status is-closed';
            }
        } catch {
            statusEl.textContent = '';
        }
    }
    actualizarEstadoHorario();
    setInterval(actualizarEstadoHorario, 60000);

    // =========================================================
    // 4. FILTRO DE SERVICIOS Y ENLACES DESDE FOOTER
    // =========================================================
    const filterBtns = Array.from(document.querySelectorAll('.filter-btn'));
    const serviceCards = Array.from(document.querySelectorAll('.service-card'));

    function aplicarFiltroServicios(categoria) {
        filterBtns.forEach((btn) => {
            const activo = btn.dataset.filter === categoria;
            btn.classList.toggle('active', activo);
            btn.setAttribute('aria-pressed', String(activo));
        });

        serviceCards.forEach((card) => {
            const coincide = categoria === 'all' || card.dataset.cat === categoria;
            card.hidden = !coincide;
            if (coincide) {
                card.classList.add('active');
            }
        });
    }

    filterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            aplicarFiltroServicios(btn.dataset.filter || 'all');
        });
    });

    document.querySelectorAll('[data-goto-filter]').forEach((link) => {
        link.addEventListener('click', () => {
            const cat = link.getAttribute('data-goto-filter');
            if (cat) aplicarFiltroServicios(cat);
        });
    });

    // =========================================================
    // 5. COTIZADOR INTERACTIVO EN TIEMPO REAL
    // =========================================================
    const CATALOGO_COTIZADOR = {
        tarjetas: {
            nombre: 'Tarjetas de presentación',
            spec: 'Couché 350g · 9 × 5.5 cm',
            modo: 'cantidad',
            precioBase: 45,
            unidadSingular: 'millar',
            unidadPlural: 'millares',
            hint: '(en millares · 1,000 u. c/u)',
            piezasPorUnidad: 1000,
            umbralDescuento: 10,
            presets: [1, 2, 5, 10],
            acabadosHint: {
                estandar: 'Brillo UV frontal',
                premium: 'Plastificado mate',
                lujo: 'Mate + UV sectorizado'
            }
        },
        volantes_a5: {
            nombre: 'Volantes publicitarios A5',
            spec: 'Couché 115g · 14.8 × 21 cm',
            modo: 'cantidad',
            precioBase: 75,
            unidadSingular: 'millar',
            unidadPlural: 'millares',
            hint: '(en millares · 1,000 u. c/u)',
            piezasPorUnidad: 1000,
            umbralDescuento: 10,
            presets: [1, 2, 5, 10],
            acabadosHint: {
                estandar: '1 cara full color',
                premium: 'Doble cara full color',
                lujo: 'Couché 150g doble cara'
            }
        },
        stickers: {
            nombre: 'Stickers personalizados',
            spec: 'Corte digital a medida',
            modo: 'cantidad',
            precioBase: 25,
            unidadSingular: 'ciento',
            unidadPlural: 'cientos',
            hint: '(en cientos · 100 u. c/u)',
            piezasPorUnidad: 100,
            umbralDescuento: 10,
            presets: [1, 3, 5, 10],
            acabadosHint: {
                estandar: 'Papel adhesivo brillo',
                premium: 'Vinil PVC impermeable',
                lujo: 'Vinil + laminado UV'
            }
        },
        invitaciones: {
            nombre: 'Invitaciones especiales',
            spec: 'Cartulina fina 240g · Eventos',
            modo: 'cantidad',
            precioBase: 85,
            unidadSingular: 'ciento',
            unidadPlural: 'cientos',
            hint: '(en cientos · 100 u. c/u)',
            piezasPorUnidad: 100,
            umbralDescuento: 5,
            presets: [1, 2, 3, 5],
            acabadosHint: {
                estandar: 'Opalina blanca fina',
                premium: 'Cartulina hilo + sobre',
                lujo: 'Troquel especial / detalles'
            }
        },
        tazas: {
            nombre: 'Tazas personalizadas 11 oz',
            spec: 'Cerámica AAA · Sublimación HD',
            modo: 'cantidad',
            precioBase: 12,
            unidadSingular: 'unidad',
            unidadPlural: 'unidades',
            hint: '(en unidades)',
            piezasPorUnidad: 1,
            umbralDescuento: 12,
            presets: [1, 6, 12, 36],
            acabadosHint: {
                estandar: 'Blanca clásica 11 oz',
                premium: 'Interior y asa de color',
                lujo: 'Taza mágica + cajita'
            }
        },
        recuerdos: {
            nombre: 'Recuerdos y merchandising',
            spec: 'Personalizados para eventos/marca',
            modo: 'cantidad',
            precioBase: 36,
            unidadSingular: 'docena',
            unidadPlural: 'docenas',
            hint: '(en docenas · 12 u. c/u)',
            piezasPorUnidad: 12,
            umbralDescuento: 10,
            presets: [1, 3, 5, 10],
            acabadosHint: {
                estandar: 'Presentación clásica',
                premium: 'Con etiqueta y empaque',
                lujo: 'Acabado especial de regalo'
            }
        },
        gigantografia: {
            nombre: 'Gigantografía en lona',
            spec: 'Lona banner 13 oz · Exterior/Interior',
            modo: 'area',
            precioBase: 18,
            umbralDescuento: 10,
            acabadosHint: {
                estandar: 'Corte al ras limpio',
                premium: 'Termosellado + ojales',
                lujo: 'Lona gruesa + bastidor/tubos'
            }
        },
        vinil: {
            nombre: 'Vinil adhesivo impreso',
            spec: 'Vinil PVC alta adherencia',
            modo: 'area',
            precioBase: 28,
            umbralDescuento: 10,
            acabadosHint: {
                estandar: 'Brillante o mate',
                premium: 'Con laminado protector',
                lujo: 'Microperforado / troquelado'
            }
        }
    };

    const ACABADOS = {
        estandar: { nombre: 'Estándar', multiplicador: 1.0 },
        premium: { nombre: 'Premium', multiplicador: 1.25 },
        lujo: { nombre: 'Lujo', multiplicador: 1.8 }
    };

    const calcForm = document.getElementById('calc-form');
    const qtyGroup = document.getElementById('qty-group');
    const dimsGroup = document.getElementById('dims-group');
    const unitHintEl = document.getElementById('unit-hint');
    const inputCantidad = document.getElementById('form-cantidad');
    const btnMinus = document.getElementById('qty-minus');
    const btnPlus = document.getElementById('qty-plus');
    const qtyPresetsContainer = document.getElementById('qty-presets');

    const inputAncho = document.getElementById('dim-ancho');
    const inputAlto = document.getElementById('dim-alto');
    const inputCopias = document.getElementById('dim-copias');
    const areaPreviewEl = document.getElementById('dims-area-preview');
    const dimPresetsContainer = document.getElementById('dim-presets');

    const optDiseno = document.getElementById('opt-diseno');
    const optEnvio = document.getElementById('opt-envio');

    const hintEstandar = document.getElementById('hint-estandar');
    const hintPremium = document.getElementById('hint-premium');
    const hintLujo = document.getElementById('hint-lujo');

    const sumProducto = document.getElementById('sum-producto');
    const sumSpec = document.getElementById('sum-spec');
    const sumAcabado = document.getElementById('sum-acabado');
    const sumCantidad = document.getElementById('sum-cantidad');
    const sumExtrasRow = document.getElementById('sum-extras-row');
    const sumExtras = document.getElementById('sum-extras');
    const sumDescuentoRow = document.getElementById('sum-descuento-row');
    const sumDescuento = document.getElementById('sum-descuento');
    const displayTotal = document.getElementById('display-total');
    const unitPriceEl = document.getElementById('unit-price');
    const summaryCard = document.getElementById('calc-summary-card');
    const calcLiveRegion = document.getElementById('calc-live-region');
    const btnEnviarCotizacion = document.getElementById('btn-enviar-cotizacion');

    let animFrameId = null;
    let ultimoTotalMostrado = 45;
    let liveAnnounceTimer = null;
    let estadoCotizacionActual = null;

    function clampNumero(raw, min, max, fallback, entero = false) {
        if (raw === '' || raw === null || raw === undefined) return fallback;
        const num = Number(raw);
        if (!Number.isFinite(num)) return fallback;
        const ajustado = entero ? Math.round(num) : num;
        return Math.min(max, Math.max(min, ajustado));
    }

    function obtenerProductoSeleccionado() {
        const checked = document.querySelector('input[name="producto"]:checked');
        return checked && CATALOGO_COTIZADOR[checked.value] ? checked.value : 'tarjetas';
    }

    function obtenerAcabadoSeleccionado() {
        const checked = document.querySelector('input[name="acabado"]:checked');
        return checked && ACABADOS[checked.value] ? checked.value : 'estandar';
    }

    function animarMonto(nuevoTotal) {
        if (!displayTotal) return;
        if (animFrameId) cancelAnimationFrame(animFrameId);

        if (prefersReducedMotion) {
            displayTotal.textContent = nuevoTotal.toFixed(2);
            ultimoTotalMostrado = nuevoTotal;
            return;
        }

        const inicio = ultimoTotalMostrado;
        const duracion = 260;
        let t0 = null;

        const paso = (ts) => {
            if (!t0) t0 = ts;
            const progreso = Math.min((ts - t0) / duracion, 1);
            const suavizado = 1 - Math.pow(1 - progreso, 3);
            const valor = inicio + (nuevoTotal - inicio) * suavizado;
            ultimoTotalMostrado = valor;
            displayTotal.textContent = valor.toFixed(2);
            if (progreso < 1) {
                animFrameId = requestAnimationFrame(paso);
            } else {
                ultimoTotalMostrado = nuevoTotal;
            }
        };

        animFrameId = requestAnimationFrame(paso);
    }

    function renderizarPresetsCantidad(prodId) {
        if (!qtyPresetsContainer || !inputCantidad) return;
        const prod = CATALOGO_COTIZADOR[prodId];
        if (!prod || prod.modo !== 'cantidad') return;

        const cantActual = Math.max(1, parseInt(inputCantidad.value, 10) || 1);
        qtyPresetsContainer.innerHTML = '';

        prod.presets.forEach((val) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'preset-chip' + (cantActual === val ? ' active' : '');
            const etiquetaUnidad = val === 1 ? prod.unidadSingular : prod.unidadPlural;
            const sufijoDesc = val >= prod.umbralDescuento ? ' (-10%)' : '';
            btn.textContent = `${val} ${etiquetaUnidad}${sufijoDesc}`;
            btn.addEventListener('click', () => {
                inputCantidad.value = String(val);
                actualizarCotizacion();
            });
            qtyPresetsContainer.appendChild(btn);
        });
    }

    function actualizarHintsProducto(prodId) {
        const prod = CATALOGO_COTIZADOR[prodId];
        if (!prod) return;

        if (hintEstandar) hintEstandar.textContent = prod.acabadosHint.estandar;
        if (hintPremium) hintPremium.textContent = prod.acabadosHint.premium;
        if (hintLujo) hintLujo.textContent = prod.acabadosHint.lujo;

        const esArea = prod.modo === 'area';
        if (qtyGroup) qtyGroup.hidden = esArea;
        if (dimsGroup) dimsGroup.hidden = !esArea;
        if (!esArea && unitHintEl) {
            unitHintEl.textContent = prod.hint;
        }
    }

    function actualizarCotizacion() {
        if (!calcForm) return;
        const prodId = obtenerProductoSeleccionado();
        const acabadoId = obtenerAcabadoSeleccionado();
        const prod = CATALOGO_COTIZADOR[prodId];
        const acabado = ACABADOS[acabadoId];

        actualizarHintsProducto(prodId);

        let total = 0;
        let aplicaDescuento = false;
        let textoCantidadResumen = '';
        let textoUnitario = '';

        if (prod.modo === 'area') {
            const ancho = clampNumero(inputAncho?.value, 0.5, 50, 1.5, false);
            const alto = clampNumero(inputAlto?.value, 0.5, 50, 1.0, false);
            const copias = clampNumero(inputCopias?.value, 1, 200, 1, true);

            const areaUnitaria = ancho * alto;
            const aplicaMinimo = areaUnitaria < 0.5;
            const areaFacturableUnitaria = Math.max(0.5, areaUnitaria);
            const areaTotal = areaFacturableUnitaria * copias;

            if (areaPreviewEl) {
                areaPreviewEl.textContent = aplicaMinimo
                    ? `Área total: ${areaTotal.toFixed(2)} m² (mín. 0.50 m² c/u)`
                    : `Área total: ${areaTotal.toFixed(2)} m²`;
            }

            let tarifaM2 = prod.precioBase * acabado.multiplicador;
            total = areaTotal * tarifaM2;

            if (areaTotal >= prod.umbralDescuento) {
                aplicaDescuento = true;
                total *= 0.9;
                tarifaM2 *= 0.9;
            }

            textoCantidadResumen = `${ancho.toFixed(2)} × ${alto.toFixed(2)} m (${copias} ${copias === 1 ? 'unidad' : 'unidades'} · ${areaTotal.toFixed(2)} m²)`;
            textoUnitario = `Tarifa estimada: S/ ${tarifaM2.toFixed(2)} por m²`;

            if (dimPresetsContainer) {
                dimPresetsContainer.querySelectorAll('.preset-chip').forEach((chip) => {
                    const cw = parseFloat(chip.dataset.w);
                    const ch = parseFloat(chip.dataset.h);
                    chip.classList.toggle('active', Math.abs(cw - ancho) < 0.01 && Math.abs(ch - alto) < 0.01);
                });
            }
        } else {
            const cantidad = clampNumero(inputCantidad?.value, 1, 999, 1, true);
            let precioLote = prod.precioBase * acabado.multiplicador;
            total = precioLote * cantidad;

            if (cantidad >= prod.umbralDescuento) {
                aplicaDescuento = true;
                total *= 0.9;
                precioLote *= 0.9;
            }

            const nombreUnidad = cantidad === 1 ? prod.unidadSingular : prod.unidadPlural;
            const totalPiezas = cantidad * prod.piezasPorUnidad;
            textoCantidadResumen = prod.piezasPorUnidad > 1
                ? `${cantidad} ${nombreUnidad} (${totalPiezas.toLocaleString('es-PE')} u.)`
                : `${cantidad} ${nombreUnidad}`;

            const costoPorPieza = total / totalPiezas;
            textoUnitario = prod.piezasPorUnidad > 1
                ? `S/ ${precioLote.toFixed(2)} por ${prod.unidadSingular} (S/ ${costoPorPieza.toFixed(2)} c/u)`
                : `S/ ${costoPorPieza.toFixed(2)} por unidad`;

            renderizarPresetsCantidad(prodId);
        }

        // Extras seleccionados
        const extrasElegidos = [];
        if (optDiseno?.checked) extrasElegidos.push('Apoyo en diseño');
        if (optEnvio?.checked) extrasElegidos.push('Envío a domicilio');

        if (sumProducto) sumProducto.textContent = prod.nombre;
        if (sumSpec) sumSpec.textContent = prod.spec;
        if (sumAcabado) sumAcabado.textContent = `${acabado.nombre} (${prod.acabadosHint[acabadoId]})`;
        if (sumCantidad) sumCantidad.textContent = textoCantidadResumen;

        if (sumExtrasRow && sumExtras) {
            if (extrasElegidos.length > 0) {
                sumExtrasRow.hidden = false;
                sumExtras.textContent = extrasElegidos.join(' + ');
            } else {
                sumExtrasRow.hidden = true;
            }
        }

        if (sumDescuentoRow && sumDescuento) {
            sumDescuentoRow.hidden = !aplicaDescuento;
            if (aplicaDescuento) {
                sumDescuento.textContent = '-10% aplicado';
            }
        }

        if (unitPriceEl) unitPriceEl.textContent = textoUnitario;
        animarMonto(total);

        if (calcLiveRegion) {
            clearTimeout(liveAnnounceTimer);
            liveAnnounceTimer = setTimeout(() => {
                calcLiveRegion.textContent = `Cotización actualizada: ${prod.nombre}, ${textoCantidadResumen}, total estimado S/ ${total.toFixed(2)}`;
            }, 350);
        }

        estadoCotizacionActual = {
            producto: prod.nombre,
            especificacion: prod.spec,
            acabado: `${acabado.nombre} (${prod.acabadosHint[acabadoId]})`,
            cantidad: textoCantidadResumen,
            extras: extrasElegidos,
            descuento: aplicaDescuento,
            total: total.toFixed(2)
        };
    }

    if (calcForm) {
        calcForm.querySelectorAll('input[name="producto"]').forEach((radio) => {
            radio.addEventListener('change', () => {
                if (inputCantidad) inputCantidad.value = '1';
                actualizarCotizacion();
            });
        });

        calcForm.querySelectorAll('input[name="acabado"]').forEach((radio) => {
            radio.addEventListener('change', actualizarCotizacion);
        });

        if (btnMinus && inputCantidad) {
            btnMinus.addEventListener('click', () => {
                const actual = parseInt(inputCantidad.value, 10) || 1;
                inputCantidad.value = String(Math.max(1, actual - 1));
                actualizarCotizacion();
            });
        }

        if (btnPlus && inputCantidad) {
            btnPlus.addEventListener('click', () => {
                const actual = parseInt(inputCantidad.value, 10) || 1;
                inputCantidad.value = String(Math.min(999, actual + 1));
                actualizarCotizacion();
            });
        }

        if (inputCantidad) {
            inputCantidad.addEventListener('input', actualizarCotizacion);
            inputCantidad.addEventListener('blur', () => {
                const limpio = clampNumero(inputCantidad.value, 1, 999, 1, true);
                inputCantidad.value = String(limpio);
                actualizarCotizacion();
            });
        }

        [
            { el: inputAncho, min: 0.5, max: 50, def: 1.5, int: false },
            { el: inputAlto, min: 0.5, max: 50, def: 1.0, int: false },
            { el: inputCopias, min: 1, max: 200, def: 1, int: true }
        ].forEach(({ el, min, max, def, int }) => {
            if (!el) return;
            el.addEventListener('input', actualizarCotizacion);
            el.addEventListener('blur', () => {
                const limpio = clampNumero(el.value, min, max, def, int);
                el.value = int ? String(limpio) : Number(limpio.toFixed(2)).toString();
                actualizarCotizacion();
            });
        });

        if (dimPresetsContainer) {
            dimPresetsContainer.querySelectorAll('.preset-chip').forEach((chip) => {
                chip.addEventListener('click', () => {
                    if (inputAncho && chip.dataset.w) inputAncho.value = chip.dataset.w;
                    if (inputAlto && chip.dataset.h) inputAlto.value = chip.dataset.h;
                    actualizarCotizacion();
                });
            });
        }

        [optDiseno, optEnvio].forEach((chk) => {
            if (chk) chk.addEventListener('change', actualizarCotizacion);
        });

        actualizarCotizacion();
    }

    if (btnEnviarCotizacion) {
        btnEnviarCotizacion.addEventListener('click', () => {
            if (!estadoCotizacionActual) actualizarCotizacion();
            const c = estadoCotizacionActual;
            if (!c) return;

            const lineas = [
                '¡Hola MARPU! He cotizado el siguiente pedido en su web:',
                '',
                `• *Producto:* ${c.producto}`,
                `• *Especificación:* ${c.especificacion}`,
                `• *Acabado:* ${c.acabado}`,
                `• *Cantidad / Medida:* ${c.cantidad}`
            ];

            if (c.descuento) {
                lineas.push('• *Beneficio:* Descuento mayorista (-10%)');
            }
            if (c.extras.length > 0) {
                lineas.push(`• *Adicionales solicitados:* ${c.extras.join(', ')}`);
            }

            lineas.push(`• *Presupuesto estimado:* S/ ${c.total}`);
            lineas.push('');
            lineas.push('¿Me confirman disponibilidad, tiempo de entrega y cómo envío mi archivo?');

            abrirWhatsApp(lineas.join('\n'));
        });
    }

    // Seleccionar un producto en el cotizador desde cualquier tarjeta o botón
    function seleccionarProductoEnCotizador(prodId) {
        const radio = document.querySelector(`input[name="producto"][value="${prodId}"]`);
        const seccionCotizar = document.getElementById('cotizar');
        if (!radio || !seccionCotizar) return;

        radio.checked = true;
        if (inputCantidad) inputCantidad.value = '1';
        actualizarCotizacion();

        seccionCotizar.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });

        if (summaryCard) {
            summaryCard.classList.remove('pulse-highlight');
            void summaryCard.offsetWidth;
            summaryCard.classList.add('pulse-highlight');
            setTimeout(() => summaryCard.classList.remove('pulse-highlight'), 1400);
        }

        const prod = CATALOGO_COTIZADOR[prodId];
        if (prod) {
            mostrarToast(`Cotizando: ${prod.nombre}`);
        }
    }

    // Delegación global para botones data-calc, data-wa y data-wa-product
    document.addEventListener('click', (e) => {
        const calcTrigger = e.target.closest('[data-calc]');
        if (calcTrigger) {
            const prodId = calcTrigger.getAttribute('data-calc');
            if (prodId) seleccionarProductoEnCotizador(prodId);
            return;
        }

        const waProductTrigger = e.target.closest('[data-wa-product]');
        if (waProductTrigger) {
            const nombre = waProductTrigger.getAttribute('data-wa-product');
            abrirWhatsApp(
                `Hola MARPU, vengo de su página web y deseo consultar precios y tiempos para: *${nombre}*.`
            );
            return;
        }

        const waGeneralTrigger = e.target.closest('[data-wa="general"]');
        if (waGeneralTrigger) {
            abrirWhatsApp(
                'Hola MARPU, vengo de su página web y me gustaría recibir asesoría para un proyecto de impresión.'
            );
        }
    });

    // =========================================================
    // 6. LIGHTBOX ACCESIBLE PARA GALERÍA
    // =========================================================
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxCaption = document.getElementById('lightbox-caption');
    const lightboxCounter = document.getElementById('lightbox-counter');
    const lightboxClose = document.getElementById('lightbox-close');
    const lightboxPrev = document.getElementById('lightbox-prev');
    const lightboxNext = document.getElementById('lightbox-next');
    const galleryItems = Array.from(document.querySelectorAll('.gallery-item'));

    let lightboxIndex = 0;
    let elementoPrevioFoco = null;

    function mostrarImagenLightbox(index) {
        if (!lightbox || galleryItems.length === 0) return;
        lightboxIndex = (index + galleryItems.length) % galleryItems.length;
        const figure = galleryItems[lightboxIndex];
        const img = figure.querySelector('img');
        const titulo = figure.querySelector('figcaption strong')?.textContent || img?.alt || '';

        if (lightboxImg && img) {
            lightboxImg.src = img.dataset.full || img.src;
            lightboxImg.alt = img.alt;
        }
        if (lightboxCaption) {
            lightboxCaption.textContent = titulo;
        }
        if (lightboxCounter) {
            lightboxCounter.textContent = `${lightboxIndex + 1} / ${galleryItems.length}`;
        }
    }

    const seccionesFondoLightbox = [
        document.getElementById('header'),
        document.getElementById('main'),
        document.querySelector('.footer'),
        document.getElementById('back-to-top'),
        document.getElementById('assistant-toggle'),
        document.getElementById('assistant')
    ].filter(Boolean);

    function alternarInertFondo(activar) {
        seccionesFondoLightbox.forEach((el) => {
            if ('inert' in el) {
                el.inert = activar;
            }
        });
    }

    function abrirLightbox(index) {
        if (!lightbox) return;
        elementoPrevioFoco = document.activeElement;
        mostrarImagenLightbox(index);
        lightbox.classList.add('active');
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.classList.add('modal-open');
        alternarInertFondo(true);
        lightboxClose?.focus();
    }

    function cerrarLightbox() {
        if (!lightbox || !lightbox.classList.contains('active')) return;
        lightbox.classList.remove('active');
        lightbox.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('modal-open');
        alternarInertFondo(false);
        if (elementoPrevioFoco && typeof elementoPrevioFoco.focus === 'function') {
            elementoPrevioFoco.focus();
        }
    }

    galleryItems.forEach((item, idx) => {
        item.addEventListener('click', () => abrirLightbox(idx));
        item.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                abrirLightbox(idx);
            }
        });
    });

    lightboxClose?.addEventListener('click', cerrarLightbox);
    lightboxPrev?.addEventListener('click', () => mostrarImagenLightbox(lightboxIndex - 1));
    lightboxNext?.addEventListener('click', () => mostrarImagenLightbox(lightboxIndex + 1));

    lightbox?.addEventListener('click', (e) => {
        if (e.target === lightbox) cerrarLightbox();
    });

    // =========================================================
    // 7. MAPA INTERACTIVO NATIVO (SIN ERRORES DE IFRAME) Y CONTACTO
    // =========================================================
    const mapContainer = document.getElementById('marpu-map');
    if (mapContainer && typeof window.L !== 'undefined') {
        const coords = [-6.769805, -79.840215]; // Juan Cuglievan 981, Chiclayo
        const mapa = window.L.map(mapContainer, {
            center: coords,
            zoom: 17,
            scrollWheelZoom: false
        });

        window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
            maxZoom: 19
        }).addTo(mapa);

        const iconoMarpu = window.L.divIcon({
            className: 'marpu-pin-wrap',
            html: '<div class="marpu-pin"></div>',
            iconSize: [40, 40],
            iconAnchor: [20, 40],
            popupAnchor: [0, -36]
        });

        const popupNode = document.createElement('div');
        popupNode.className = 'marpu-popup';
        const popupTitle = document.createElement('strong');
        popupTitle.textContent = 'MARPU Imprenta';
        const popupAddr = document.createElement('span');
        popupAddr.textContent = 'Juan Cuglievan 981, Chiclayo';
        popupNode.appendChild(popupTitle);
        popupNode.appendChild(popupAddr);

        window.L.marker(coords, { icon: iconoMarpu })
            .addTo(mapa)
            .bindPopup(popupNode)
            .openPopup();
    }

    const contactForm = document.getElementById('contact-form');
    const cfError = document.getElementById('cf-error');

    if (contactForm) {
        const nombreInput = document.getElementById('cf-nombre');
        const servicioInput = document.getElementById('cf-servicio');
        const mensajeInput = document.getElementById('cf-mensaje');

        [nombreInput, mensajeInput].forEach((campo) => {
            campo?.addEventListener('input', () => {
                campo.removeAttribute('aria-invalid');
                if (cfError) cfError.textContent = '';
            });
        });

        contactForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const nombre = nombreInput?.value.trim() || '';
            const servicio = servicioInput?.value || 'Impresión general';
            const detalle = mensajeInput?.value.trim() || '';

            if (!nombre) {
                if (cfError) cfError.textContent = 'Por favor, ingresa tu nombre o el de tu empresa.';
                nombreInput?.setAttribute('aria-invalid', 'true');
                nombreInput?.focus();
                return;
            }
            if (!detalle) {
                if (cfError) cfError.textContent = 'Cuéntanos brevemente qué deseas imprimir para ayudarte mejor.';
                mensajeInput?.setAttribute('aria-invalid', 'true');
                mensajeInput?.focus();
                return;
            }

            if (cfError) cfError.textContent = '';

            const texto = [
                `Hola MARPU, soy *${nombre}*.`,
                `Me interesa cotizar: *${servicio}*.`,
                '',
                `*Detalles del proyecto:*`,
                detalle
            ].join('\n');

            abrirWhatsApp(texto);
            contactForm.reset();
            mostrarToast('Abriendo WhatsApp con tu consulta...');
        });
    }

    // =========================================================
    // 8. ASESOR GRÁFICO INTERACTIVO (SEGURO, SIN CLAVES EXPUESTAS)
    // =========================================================
    const assistantToggle = document.getElementById('assistant-toggle');
    const assistantClose = document.getElementById('assistant-close');
    const assistantModal = document.getElementById('assistant');
    const assistantMessages = document.getElementById('assistant-messages');
    const assistantChips = document.getElementById('assistant-chips');
    const assistantForm = document.getElementById('assistant-form');
    const assistantInput = document.getElementById('assistant-input');

    const CHIPS_SUGERIDOS = [
        { label: '¿Qué papel elegir?', query: '¿Qué papel me recomiendas para tarjetas y volantes?' },
        { label: 'Formatos de archivo', query: '¿En qué formato envío mi diseño?' },
        { label: 'Tiempos de entrega', query: '¿Cuánto demora un pedido?' },
        { label: 'Pagos y delivery', query: '¿Qué métodos de pago y envío tienen?' },
        { label: 'Dirección y horario', query: '¿Dónde están ubicados y cuál es su horario?' }
    ];

    function normalizarTexto(str) {
        return str
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }

    function obtenerRespuestaAsesor(preguntaOriginal) {
        const q = normalizarTexto(preguntaOriginal);

        if (/(tarjeta|presentacion|membret|carpeta|corporativ)/.test(q)) {
            return {
                texto: 'Para tarjetas de presentación recomendamos Couché de 350g. El plastificado mate da un toque ejecutivo y elegante, mientras que el brillo UV resalta colores intensos. Si buscas máximo impacto, elige acabado Lujo con barniz UV sectorizado.',
                accion: { texto: 'Cotizar tarjetas', tipo: 'calc', valor: 'tarjetas' }
            };
        }
        if (/(volante|flyer|triptico|diptico|afiche|publicidad)/.test(q)) {
            return {
                texto: 'Para campañas masivas, los volantes A5 en Couché 115g a full color ofrecen excelente relación impacto-precio. Para catálogos cortos o trípticos corporativos sugerimos Couché 150g impreso a doble cara.',
                accion: { texto: 'Cotizar volantes A5', tipo: 'calc', valor: 'volantes_a5' }
            };
        }
        if (/(sticker|etiqueta|adhesiv|troquel)/.test(q)) {
            return {
                texto: 'Si tus etiquetas irán en bolsas o cajas secas, el papel adhesivo brillante funciona genial. Si irán en botellas frías, frascos lavables o exteriores, elige acabado Premium en Vinil PVC impermeable con troquel digital.',
                accion: { texto: 'Cotizar stickers', tipo: 'calc', valor: 'stickers' }
            };
        }
        if (/(invitacion|boda|quince|bautizo|cumple|evento)/.test(q)) {
            return {
                texto: 'Para bodas, quinceañeros y eventos trabajamos con Opalina blanca de alto gramaje y Cartulina Hilo texturizada con sobres, además de acabados troquelados especiales.',
                accion: { texto: 'Cotizar invitaciones', tipo: 'calc', valor: 'invitaciones' }
            };
        }
        if (/(taza|mug|sublima|recuerdo|regalo|souvenir|merch)/.test(q)) {
            return {
                texto: 'Sublimamos tazas de cerámica calidad AAA de 11 oz desde 1 sola unidad (blancas, con interior de color o mágicas térmicas). A partir de 12 unidades obtienes 10% de descuento automático.',
                accion: { texto: 'Cotizar tazas', tipo: 'calc', valor: 'tazas' }
            };
        }
        if (/(gigantografia|banner|lona|vinil|vitrina|formato|cartel|letrero)/.test(q)) {
            return {
                texto: 'En gran formato imprimimos Gigantografías en lona 13 oz resistentes al sol y lluvia (con termosellado y ojales en opción Premium) y Viniles adhesivos PVC para vitrinas, paredes o vehículos. Puedes calcular tu medida exacta en metros.',
                accion: { texto: 'Calcular por m²', tipo: 'calc', valor: 'gigantografia' }
            };
        }
        if (/(papel|couche|opalina|gramaje|acabado|mate|brill)/.test(q)) {
            return {
                texto: 'Guía rápida de materiales: Couché 115–150g para volantes; Couché 300–350g para tarjetas y carpetas; Opalina o Hilo 240g para invitaciones; Vinil PVC para etiquetas impermeables y vitrinas; Lona 13 oz para banners exteriores.',
                accion: { texto: 'Ir a la calculadora', tipo: 'calc', valor: 'tarjetas' }
            };
        }
        if (/(formato|archivo|canva|pdf|illustrator|corel|resolucion|dpi|diseno)/.test(q)) {
            return {
                texto: 'Aceptamos PDF, enlaces/descargas de Canva, Illustrator (AI), CorelDRAW (CDR), PSD y JPG/PNG en 300 DPI. Deja 3 mm de margen interno para textos importantes. ¡Revisamos tu archivo gratis antes de imprimir! Si no tienes diseño, también podemos elaborarlo.',
                accion: { texto: 'Enviar mi archivo por WhatsApp', tipo: 'wa', valor: 'Hola MARPU, quiero enviar mi diseño para que me ayuden a revisarlo y cotizar.' }
            };
        }
        if (/(tiempo|demora|entrega|cuando|urgente|rapido)/.test(q)) {
            return {
                texto: 'Los pedidos digitales (tazas, stickers cortos, gigantografías y viniles) suelen estar listos en 24 a 48 h hábiles. Los tirajes por millar con plastificado toman de 2 a 4 días hábiles. Si tienes una urgencia, consúltanos para priorizar tu entrega.',
                accion: { texto: 'Consultar disponibilidad hoy', tipo: 'wa', valor: 'Hola MARPU, quisiera consultar el tiempo de entrega para un pedido.' }
            };
        }
        if (/(pago|yape|plin|transferencia|envio|delivery|domicilio)/.test(q)) {
            return {
                texto: 'Aceptamos pagos por Yape, Plin y transferencias bancarias. Puedes recoger sin costo en nuestro local o solicitar delivery directo a tu casa u oficina en Chiclayo.',
                accion: { texto: 'Hacer pedido ahora', tipo: 'calc', valor: 'tarjetas' }
            };
        }
        if (/(ubicacion|direccion|donde|chiclayo|horario|abierto|local|tienda)/.test(q)) {
            return {
                texto: 'Estamos en Juan Cuglievan 981, pleno centro de Chiclayo. Atendemos de lunes a sábado de 9:00 a.m. a 7:00 p.m.',
                accion: { texto: 'Ver mapa y contacto', tipo: 'scroll', valor: '#contacto' }
            };
        }
        if (/(precio|costo|cuanto|cotiza|presupuesto)/.test(q)) {
            return {
                texto: 'Puedes obtener un presupuesto estimado al instante en nuestra calculadora online eligiendo producto, acabado y cantidad o medidas en metros.',
                accion: { texto: 'Abrir calculadora de precios', tipo: 'scroll', valor: '#cotizar' }
            };
        }

        return {
            texto: 'Con gusto te asesoramos en ese requerimiento específico. Puedes probar nuestra calculadora online o enviarnos tu consulta directa por WhatsApp para que un especialista de MARPU te responda al instante.',
            accion: {
                texto: 'Consultar este caso por WhatsApp',
                tipo: 'wa',
                valor: `Hola MARPU, tengo la siguiente consulta desde su web: ${preguntaOriginal}`
            }
        };
    }

    function renderizarTextoSeguroConNegritas(contenedor, texto) {
        const lineas = texto.split(/\n+/);
        lineas.forEach((linea, idx) => {
            if (!linea.trim()) return;
            const p = document.createElement('p');
            if (idx > 0) p.style.marginTop = '6px';
            const fragmentos = linea.split(/(\*\*[^*]+\*\*)/g);
            fragmentos.forEach((frag) => {
                if (frag.startsWith('**') && frag.endsWith('**') && frag.length > 4) {
                    const strong = document.createElement('strong');
                    strong.textContent = frag.slice(2, -2);
                    p.appendChild(strong);
                } else if (frag) {
                    p.appendChild(document.createTextNode(frag));
                }
            });
            contenedor.appendChild(p);
        });
    }

    function agregarMensajeChat(texto, remitente, accion) {
        if (!assistantMessages) return;
        const burbuja = document.createElement('div');
        burbuja.className = `msg ${remitente === 'user' ? 'msg-user' : 'msg-bot'}`;

        if (remitente === 'bot') {
            renderizarTextoSeguroConNegritas(burbuja, texto);
        } else {
            const parrafo = document.createElement('p');
            parrafo.textContent = texto;
            burbuja.appendChild(parrafo);
        }

        if (accion && remitente === 'bot') {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'msg-action';
            btn.textContent = accion.texto + ' →';
            btn.addEventListener('click', () => {
                if (accion.tipo === 'calc') {
                    cerrarAsesor();
                    seleccionarProductoEnCotizador(accion.valor);
                } else if (accion.tipo === 'wa') {
                    abrirWhatsApp(accion.valor);
                } else if (accion.tipo === 'scroll') {
                    cerrarAsesor();
                    document.querySelector(accion.valor)?.scrollIntoView({
                        behavior: prefersReducedMotion ? 'auto' : 'smooth'
                    });
                }
            });
            burbuja.appendChild(btn);
        }

        assistantMessages.appendChild(burbuja);
        assistantMessages.scrollTop = assistantMessages.scrollHeight;
    }

    function abrirAsesor() {
        if (!assistantModal || !assistantToggle) return;
        assistantModal.classList.add('active');
        assistantModal.setAttribute('aria-hidden', 'false');
        assistantToggle.setAttribute('aria-expanded', 'true');
        setTimeout(() => assistantInput?.focus(), 80);
    }

    function cerrarAsesor() {
        if (!assistantModal || !assistantToggle) return;
        assistantModal.classList.remove('active');
        assistantModal.setAttribute('aria-hidden', 'true');
        assistantToggle.setAttribute('aria-expanded', 'false');
    }

    if (assistantToggle && assistantModal) {
        // Mensaje de bienvenida inicial
        agregarMensajeChat(
            '¡Hola! Soy tu Asesor Gráfico MARPU. Pregúntame sobre tipos de papel, acabados, formatos de diseño, tiempos de entrega o elige una opción rápida:',
            'bot'
        );

        if (assistantChips) {
            CHIPS_SUGERIDOS.forEach((chip) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'chip-btn';
                btn.textContent = chip.label;
                btn.addEventListener('click', () => {
                    procesarConsultaAsesor(chip.query);
                });
                assistantChips.appendChild(btn);
            });
        }

        assistantToggle.addEventListener('click', () => {
            if (assistantModal.classList.contains('active')) {
                cerrarAsesor();
            } else {
                abrirAsesor();
            }
        });

        assistantClose?.addEventListener('click', () => {
            cerrarAsesor();
            assistantToggle?.focus();
        });
    }

    const historialAsesorIA = [];
    let consultaEnCurso = false;

    async function procesarConsultaAsesor(textoUsuario) {
        const limpio = textoUsuario.trim();
        if (!limpio || consultaEnCurso) return;

        consultaEnCurso = true;
        agregarMensajeChat(limpio, 'user');
        if (assistantInput) assistantInput.value = '';

        const submitBtn = assistantForm?.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;

        // Burbuja temporal de escritura
        const typingBubble = document.createElement('div');
        typingBubble.className = 'msg msg-typing';
        typingBubble.textContent = 'El asesor está redactando...';
        if (assistantMessages) {
            assistantMessages.appendChild(typingBubble);
            assistantMessages.scrollTop = assistantMessages.scrollHeight;
        }

        const localFallback = obtenerRespuestaAsesor(limpio);
        let textoRespuesta = localFallback.texto;

        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 12000);
            const resp = await fetch(AI_PROXY_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: limpio,
                    history: historialAsesorIA.slice(-6)
                }),
                signal: controller.signal
            });
            clearTimeout(timer);

            if (resp.ok) {
                const data = await resp.json();
                if (data && typeof data.reply === 'string' && data.reply.trim()) {
                    textoRespuesta = data.reply.trim();
                }
            }
        } catch {
            // Si no hay backend activo (ej. GitHub Pages estático) o sin red, usa respuesta experta local
        }

        typingBubble.remove();
        agregarMensajeChat(textoRespuesta, 'bot', localFallback.accion);

        historialAsesorIA.push({ role: 'user', text: limpio });
        historialAsesorIA.push({ role: 'model', text: textoRespuesta });

        if (submitBtn) submitBtn.disabled = false;
        consultaEnCurso = false;
        assistantInput?.focus();
    }

    if (assistantForm) {
        assistantForm.addEventListener('submit', (e) => {
            e.preventDefault();
            procesarConsultaAsesor(assistantInput?.value || '');
        });
    }

    // Atajos globales de teclado (Escape, flechas en Lightbox)
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (lightbox?.classList.contains('active')) {
                cerrarLightbox();
            } else if (assistantModal?.classList.contains('active')) {
                cerrarAsesor();
                assistantToggle?.focus();
            } else if (mobileMenu?.classList.contains('active')) {
                cerrarMenuMovil();
                mobileMenuBtn?.focus();
            }
        } else if (lightbox?.classList.contains('active')) {
            if (e.key === 'ArrowLeft') mostrarImagenLightbox(lightboxIndex - 1);
            if (e.key === 'ArrowRight') mostrarImagenLightbox(lightboxIndex + 1);
            if (e.key === 'Tab') {
                const controles = [lightboxClose, lightboxPrev, lightboxNext].filter(Boolean);
                if (controles.length > 0) {
                    const primero = controles[0];
                    const ultimo = controles[controles.length - 1];
                    if (e.shiftKey && document.activeElement === primero) {
                        e.preventDefault();
                        ultimo.focus();
                    } else if (!e.shiftKey && document.activeElement === ultimo) {
                        e.preventDefault();
                        primero.focus();
                    }
                }
            }
        }
    });
})();
