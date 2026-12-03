/* Gonpalu Presupuestos - app.js */
(function () {
  "use strict";

  var DEFECTO = {
    costeKm: 1.20,
    costeHora: 20,
    margen: 25,
    empresa: "Gonpalu Transportes y Servicios SL",
    nif: "B19312131",
    direccion: "C/ Echegaray 535, Montecalderón, 19170 El Casar (Guadalajara)",
    telefono: "659 088 499",
    email: "gonpalusl@hotmail.com",
    tarifas: [
      { nombre: "Lanzadera Rhenus", precio: 170 },
      { nombre: "Vinoteca pequeña", precio: 60 },
      { nombre: "Vinoteca grande", precio: 90 },
      { nombre: "Pellets (Richard)", precio: 80 }
    ]
  };

  var ajustes = cargarAjustes();
  var ultimoPdf = null;
  var ultimoNombrePdf = "presupuesto.pdf";

  function cargarAjustes() {
    var a = JSON.parse(JSON.stringify(DEFECTO));
    try {
      var g = JSON.parse(localStorage.getItem("gonpalu-ajustes"));
      if (g && typeof g === "object") {
        Object.keys(g).forEach(function (k) {
          // los valores guardados vacíos no pisan los datos de empresa por defecto
          if (k === "nif" || k === "direccion" || k === "empresa" || k === "telefono") {
            if (g[k]) a[k] = g[k];
          } else if (k === "tarifas") {
            if (Array.isArray(g[k]) && g[k].length) a[k] = g[k];
          } else if (g[k] !== undefined && g[k] !== null && g[k] !== "") {
            a[k] = g[k];
          }
        });
      }
    } catch (e) {}
    return a;
  }
  function guardarAjustes() {
    localStorage.setItem("gonpalu-ajustes", JSON.stringify(ajustes));
  }
  function num(id) {
    var v = parseFloat((document.getElementById(id).value || "").replace(",", "."));
    return isNaN(v) ? 0 : v;
  }
  function txt(id) {
    return (document.getElementById(id).value || "").trim();
  }
  function eur(n) {
    return n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  }
  function eurPdf(n) {
    var s = n.toFixed(2).replace(".", ",");
    var partes = s.split(",");
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return partes.join(",") + " EUR";
  }
  function $(id) { return document.getElementById(id); }
  function fechaBonita(iso) {
    if (!iso) return "";
    var p = iso.split("-");
    if (p.length !== 3) return iso;
    return p[2] + "/" + p[1] + "/" + p[0];
  }

  /* ---------- Navegación ---------- */
  var vistas = { "nav-calc": "vista-calc", "nav-pres": "vista-pres", "nav-ajustes": "vista-ajustes" };
  Object.keys(vistas).forEach(function (navId) {
    $(navId).addEventListener("click", function () {
      Object.keys(vistas).forEach(function (k) {
        $(vistas[k]).classList.toggle("oculto", k !== navId);
        $(k).classList.toggle("activo", k === navId);
      });
      window.scrollTo(0, 0);
    });
  });

  /* ---------- Calculadora ---------- */
  function recalcular() {
    var km = num("km"), horas = num("horas"), peajes = num("peajes");
    var cKm = km * ajustes.costeKm;
    var cHoras = horas * ajustes.costeHora;
    var coste = cKm + cHoras + peajes;
    var margen = coste * (ajustes.margen / 100);
    var precio = coste + margen;
    var redondeo = precio > 0 ? Math.ceil(precio / 5) * 5 : 0;
    $("r-km").textContent = eur(cKm);
    $("r-horas").textContent = eur(cHoras);
    $("r-peajes").textContent = eur(peajes);
    $("r-coste").textContent = eur(coste);
    $("r-margen-pct").textContent = ajustes.margen;
    $("r-margen").textContent = eur(margen);
    $("r-precio").textContent = redondeo > 0 ? redondeo.toLocaleString("es-ES") + " €" : "0 €";
    return redondeo;
  }
  ["km", "horas", "peajes"].forEach(function (id) {
    $(id).addEventListener("input", recalcular);
  });
  $("btn-usar").addEventListener("click", function () {
    var precio = recalcular();
    if (precio <= 0) return;
    $("nav-pres").click();
    $("precio").value = precio;
    var km = num("km");
    if (km > 0) $("pkm").value = km;
    totales();
    window.scrollTo(0, 0);
  });

  /* ---------- Presupuesto ---------- */
  function pintarChips() {
    var c = $("chips");
    c.innerHTML = "";
    ajustes.tarifas.forEach(function (t) {
      var b = document.createElement("button");
      b.className = "chip";
      b.type = "button";
      b.textContent = t.nombre + " · " + t.precio + " €";
      b.addEventListener("click", function () {
        $("precio").value = t.precio;
        totales();
      });
      c.appendChild(b);
    });
  }
  function totales() {
    var sub = num("precio");
    var iva = sub * 0.21;
    $("p-sub").textContent = eur(sub);
    $("p-iva").textContent = eur(iva);
    $("p-total").textContent = eur(sub + iva);
  }
  $("precio").addEventListener("input", totales);

  /* ---------- clientes guardados ---------- */
  function cargarClientes() {
    try { var c = JSON.parse(localStorage.getItem("gonpalu-clientes")); if (Array.isArray(c)) return c; } catch (e) {}
    return [];
  }
  function guardarClientes(c) { localStorage.setItem("gonpalu-clientes", JSON.stringify(c)); }
  function pintarChipsClientes() {
    var box = $("chips-clientes");
    box.innerHTML = "";
    cargarClientes().forEach(function (c) {
      var b = document.createElement("button");
      b.className = "chip"; b.textContent = c.nombre;
      b.addEventListener("click", function () {
        $("cliente").value = c.nombre || "";
        $("cliente-cif").value = c.cif || "";
        $("cliente-tel").value = c.tel || "";
        $("cliente-dir").value = c.dir || "";
      });
      box.appendChild(b);
    });
  }
  $("btn-guardar-cliente").addEventListener("click", function () {
    var nombre = txt("cliente");
    if (!nombre) { alert("Pon primero el nombre del cliente."); return; }
    var clientes = cargarClientes().filter(function (c) { return c.nombre !== nombre; });
    clientes.push({ nombre: nombre, cif: txt("cliente-cif"), tel: txt("cliente-tel"), dir: txt("cliente-dir") });
    guardarClientes(clientes);
    pintarChipsClientes();
    var b = $("btn-guardar-cliente");
    b.textContent = "✅ Guardado";
    setTimeout(function () { b.textContent = "📇 Guardar este cliente"; }, 2000);
  });
  pintarChipsClientes();

  /* ---------- PDF ---------- */
  $("btn-pdf").addEventListener("click", function () {
    var cliente = txt("cliente");
    var precio = num("precio");
    if (!cliente) { alert("Pon el nombre del cliente."); return; }
    if (precio <= 0) { alert("Pon el precio del servicio."); return; }

    var iva = precio * 0.21;
    var total = precio + iva;
    var hoy = new Date();
    var fEmision = ("0" + hoy.getDate()).slice(-2) + "/" + ("0" + (hoy.getMonth() + 1)).slice(-2) + "/" + hoy.getFullYear();
    var fServicio = fechaBonita(txt("fecha")) || fEmision;
    var kmT = num("pkm");

    var doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
    var x = 20, y = 20, ancho = 170;

    // Logo arriba a la derecha
    if (window.GONPALU_LOGO) {
      var lw = 40, lh = lw * (window.GONPALU_LOGO_RATIO || 0.65);
      doc.addImage(window.GONPALU_LOGO, "JPEG", x + ancho - lw, 10, lw, lh);
    }
    // Empresa centrada
    doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.setTextColor(26, 58, 92);
    doc.text(ajustes.empresa || "Gonpalu", 105, y, { align: "center" });
    y += 6;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(90, 90, 90);
    var d1 = [];
    if (ajustes.nif) d1.push("NIF " + ajustes.nif);
    if (ajustes.telefono) d1.push("Tel. " + ajustes.telefono);
    if (ajustes.email) d1.push(ajustes.email);
    if (d1.length) { doc.text(d1.join("  ·  "), 105, y, { align: "center" }); y += 5; }
    if (ajustes.direccion) { doc.text(ajustes.direccion, 105, y, { align: "center" }); y += 5; }

    y += 8;
    doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.setTextColor(26, 58, 92);
    doc.text("PRESUPUESTO DE TRANSPORTE", x, y);
    y += 6;
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(90, 90, 90);
    doc.text("Gonpalu transportes " + fEmision, x, y);
    y += 9;

    function campo(etiqueta, valor) {
      if (!valor) return;
      if (y > 255) { doc.addPage(); y = 25; }
      doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(26, 58, 92);
      doc.text(etiqueta, x, y);
      y += 5.5;
      doc.setFont("helvetica", "normal"); doc.setFontSize(12); doc.setTextColor(34, 34, 34);
      var lineas = doc.splitTextToSize(valor, ancho);
      doc.text(lineas, x, y);
      y += lineas.length * 5.5 + 5;
    }

    var datosCliente = [cliente];
    if (txt("cliente-dir")) datosCliente.push(txt("cliente-dir"));
    var lineaFiscal = [];
    if (txt("cliente-cif")) lineaFiscal.push("CIF " + txt("cliente-cif"));
    if (txt("cliente-tel")) lineaFiscal.push("Tel. " + txt("cliente-tel"));
    if (lineaFiscal.length) datosCliente.push(lineaFiscal.join("  ·  "));
    campo("Cliente", datosCliente.join("\n"));
    campo("Fecha del servicio", fServicio);
    campo("Origen", txt("origen"));
    campo("Destino", txt("destino"));
    campo("Mercancía", txt("mercancia"));
    campo("Observaciones", txt("observ"));

    campo("Precio sin IVA del servicio", eurPdf(precio));
    if (kmT > 0) {
      doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(34, 34, 34);
      doc.text(kmT.toLocaleString("es-ES") + " km totales.", x, y);
      y += 9;
    } else {
      y += 4;
    }

    doc.setFont("helvetica", "normal"); doc.setFontSize(12); doc.setTextColor(34, 34, 34);
    var xt = x + 100, xv = x + ancho - 2;
    doc.text("IVA (21%):", xt, y); doc.text(eurPdf(iva), xv, y, { align: "right" }); y += 8;
    doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.setTextColor(26, 58, 92);
    doc.text("TOTAL:", xt, y); doc.text(eurPdf(total), xv, y, { align: "right" });
    y += 14;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(120, 120, 120);
    doc.text("Presupuesto válido durante 30 días.", x, y);

    ultimoNombrePdf = "presupuesto-" + cliente.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".pdf";
    ultimoPdf = doc.output("blob");
    doc.save(ultimoNombrePdf);

    $("btn-compartir").classList.remove("oculto");
    $("aviso-share").classList.remove("oculto");
  });

  $("btn-compartir").addEventListener("click", function () {
    if (!ultimoPdf) return;
    var fichero = new File([ultimoPdf], ultimoNombrePdf, { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [fichero] })) {
      navigator.share({ files: [fichero], title: "Presupuesto" }).catch(function () {});
    } else {
      var url = URL.createObjectURL(ultimoPdf);
      var a = document.createElement("a");
      a.href = url; a.download = ultimoNombrePdf; a.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
    }
  });

  /* ---------- Ajustes ---------- */
  function pintarAjustes() {
    $("a-costekm").value = ajustes.costeKm;
    $("a-costehora").value = ajustes.costeHora;
    $("a-margen").value = ajustes.margen;
    $("a-empresa").value = ajustes.empresa;
    $("a-nif").value = ajustes.nif;
    $("a-direccion").value = ajustes.direccion;
    $("a-telefono").value = ajustes.telefono;
    $("a-email").value = ajustes.email;
    var cont = $("tarifas-edit");
    cont.innerHTML = "";
    ajustes.tarifas.forEach(function (t) {
      var fila = document.createElement("div");
      fila.className = "partida";
      fila.style.cssText = "display:flex;gap:8px;align-items:center;margin-top:10px;";
      var ci = document.createElement("input");
      ci.className = "concepto"; ci.value = t.nombre; ci.style.flex = "3"; ci.style.fontSize = "18px";
      var ii = document.createElement("input");
      ii.className = "importe"; ii.type = "number"; ii.value = t.precio; ii.style.flex = "1.4"; ii.style.fontSize = "18px";
      var x = document.createElement("button");
      x.type = "button"; x.textContent = "✕";
      x.style.cssText = "background:#4a2c2c;color:#ff9c9c;border:none;border-radius:12px;font-size:20px;width:46px;height:46px;cursor:pointer;";
      x.addEventListener("click", function () { fila.remove(); });
      fila.appendChild(ci); fila.appendChild(ii); fila.appendChild(x);
      cont.appendChild(fila);
    });
  }
  $("btn-tarifa").addEventListener("click", function () {
    var cont = $("tarifas-edit");
    var fila = document.createElement("div");
    fila.style.cssText = "display:flex;gap:8px;align-items:center;margin-top:10px;";
    var ci = document.createElement("input");
    ci.className = "concepto"; ci.placeholder = "Nombre de la tarifa"; ci.style.flex = "3"; ci.style.fontSize = "18px";
    var ii = document.createElement("input");
    ii.className = "importe"; ii.type = "number"; ii.placeholder = "€"; ii.style.flex = "1.4"; ii.style.fontSize = "18px";
    var x = document.createElement("button");
    x.type = "button"; x.textContent = "✕";
    x.style.cssText = "background:#4a2c2c;color:#ff9c9c;border:none;border-radius:12px;font-size:20px;width:46px;height:46px;cursor:pointer;";
    x.addEventListener("click", function () { fila.remove(); });
    fila.appendChild(ci); fila.appendChild(ii); fila.appendChild(x);
    cont.appendChild(fila);
  });
  $("btn-guardar").addEventListener("click", function () {
    ajustes.costeKm = num("a-costekm") || DEFECTO.costeKm;
    ajustes.costeHora = num("a-costehora") || DEFECTO.costeHora;
    ajustes.margen = num("a-margen");
    ajustes.empresa = txt("a-empresa");
    ajustes.nif = txt("a-nif");
    ajustes.direccion = txt("a-direccion");
    ajustes.telefono = txt("a-telefono");
    ajustes.email = txt("a-email");
    var tarifas = [];
    $("tarifas-edit").querySelectorAll("div").forEach(function (f) {
      var n = (f.querySelector(".concepto") || {}).value || "";
      var p = parseFloat((((f.querySelector(".importe") || {}).value) || "").replace(",", "."));
      n = n.trim();
      if (n && !isNaN(p) && p > 0) tarifas.push({ nombre: n, precio: p });
    });
    if (tarifas.length) ajustes.tarifas = tarifas;
    guardarAjustes();
    pintarChips();
    recalcular();
    $("guardado-ok").textContent = "Guardado ✔";
    setTimeout(function () { $("guardado-ok").textContent = ""; }, 2500);
  });

  /* ---------- Arranque ---------- */
  var logoImg = $("logo-img");
  if (logoImg && window.GONPALU_LOGO) logoImg.src = window.GONPALU_LOGO;
  // fecha del servicio: hoy por defecto
  (function () {
    var h = new Date();
    $("fecha").value = h.getFullYear() + "-" + ("0" + (h.getMonth() + 1)).slice(-2) + "-" + ("0" + h.getDate()).slice(-2);
  })();
  pintarChips();
  pintarAjustes();
  recalcular();
  totales();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();
