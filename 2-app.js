/* Gonpalu Presupuestos - app.js */
(function () {
  "use strict";

  var DEFECTO = {
    costeKm: 1.20,
    costeHora: 20,
    margen: 25,
    empresa: "Gonpalu Transportes y Servicios SL",
    nif: "",
    direccion: "",
    telefono: "639 407 348",
    email: "gonpalusl@hotmail.com",
    web: "www.gonpalu.com",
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
    try {
      var g = JSON.parse(localStorage.getItem("gonpalu-ajustes"));
      if (g && typeof g === "object") {
        var a = Object.assign({}, DEFECTO, g);
        if (!Array.isArray(a.tarifas) || !a.tarifas.length) a.tarifas = DEFECTO.tarifas.slice();
        return a;
      }
    } catch (e) {}
    return JSON.parse(JSON.stringify(DEFECTO));
  }
  function guardarAjustes() {
    localStorage.setItem("gonpalu-ajustes", JSON.stringify(ajustes));
  }
  function num(id) {
    var v = parseFloat((document.getElementById(id).value || "").replace(",", "."));
    return isNaN(v) ? 0 : v;
  }
  function eur(n) {
    return n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  }
  function eurPdf(n) {
    // jsPDF fuentes estándar: mejor formato manual sin separador de miles raro
    var s = n.toFixed(2).replace(".", ",");
    var partes = s.split(",");
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return partes.join(",") + " EUR";
  }
  function $(id) { return document.getElementById(id); }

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
    var km = num("km"), horas = num("horas");
    var desc = "Servicio de transporte";
    if (km > 0) desc += " (" + km + " km";
    if (horas > 0) desc += (km > 0 ? ", " : " (") + horas + " h";
    if (km > 0 || horas > 0) desc += ")";
    agregarPartida(desc, precio);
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
      b.addEventListener("click", function () { agregarPartida(t.nombre, t.precio); });
      c.appendChild(b);
    });
  }
  function agregarPartida(concepto, importe) {
    var fila = document.createElement("div");
    fila.className = "partida";
    var ci = document.createElement("input");
    ci.className = "concepto"; ci.type = "text"; ci.placeholder = "Concepto";
    ci.value = concepto || "";
    var ii = document.createElement("input");
    ii.className = "importe"; ii.type = "number"; ii.inputMode = "decimal"; ii.placeholder = "€";
    ii.min = "0";
    if (importe != null) ii.value = importe;
    var x = document.createElement("button");
    x.className = "borrar"; x.type = "button"; x.textContent = "✕";
    x.addEventListener("click", function () { fila.remove(); totales(); });
    ii.addEventListener("input", totales);
    ci.addEventListener("input", totales);
    fila.appendChild(ci); fila.appendChild(ii); fila.appendChild(x);
    $("partidas").appendChild(fila);
    totales();
  }
  function leerPartidas() {
    var out = [];
    var filas = $("partidas").querySelectorAll(".partida");
    for (var i = 0; i < filas.length; i++) {
      var c = filas[i].querySelector(".concepto").value.trim();
      var imp = parseFloat((filas[i].querySelector(".importe").value || "").replace(",", "."));
      if (c && !isNaN(imp) && imp > 0) out.push({ concepto: c, importe: imp });
    }
    return out;
  }
  function totales() {
    var p = leerPartidas();
    var sub = p.reduce(function (s, x) { return s + x.importe; }, 0);
    var iva = sub * 0.21;
    $("p-sub").textContent = eur(sub);
    $("p-iva").textContent = eur(iva);
    $("p-total").textContent = eur(sub + iva);
  }
  $("btn-linea").addEventListener("click", function () { agregarPartida("", null); });

  /* ---------- PDF ---------- */
  $("btn-pdf").addEventListener("click", function () {
    var partidas = leerPartidas();
    var cliente = $("cliente").value.trim();
    if (!cliente) { alert("Pon el nombre del cliente."); return; }
    if (!partidas.length) { alert("Añade al menos un servicio con su precio."); return; }

    var sub = partidas.reduce(function (s, x) { return s + x.importe; }, 0);
    var iva = sub * 0.21;
    var total = sub + iva;
    var hoy = new Date();
    var f = ("0" + hoy.getDate()).slice(-2) + "/" + ("0" + (hoy.getMonth() + 1)).slice(-2) + "/" + hoy.getFullYear();
    var numPres = hoy.getFullYear() + ("0" + (hoy.getMonth() + 1)).slice(-2) + ("0" + hoy.getDate()).slice(-2);

    var doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
    var x = 20, y = 20, ancho = 170;

    if (window.GONPALU_LOGO) {
      var lw = 42, lh = lw * (window.GONPALU_LOGO_RATIO || 0.65);
      doc.addImage(window.GONPALU_LOGO, "JPEG", x + ancho - lw, 12, lw, lh);
    }
    doc.setFont("helvetica", "bold"); doc.setFontSize(20); doc.setTextColor(26, 58, 92);
    doc.text(ajustes.empresa || "Gonpalu", x, y);
    y += 7;
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(80, 80, 80);
    var datos = [];
    if (ajustes.nif) datos.push("NIF: " + ajustes.nif);
    if (ajustes.direccion) datos.push(ajustes.direccion);
    if (ajustes.telefono) datos.push("Telf: " + ajustes.telefono);
    if (ajustes.email) datos.push(ajustes.email);
    if (ajustes.web) datos.push(ajustes.web);
    datos.forEach(function (d) { doc.text(d, x, y); y += 5; });

    y += 8;
    doc.setFont("helvetica", "bold"); doc.setFontSize(26); doc.setTextColor(232, 130, 30);
    doc.text("PRESUPUESTO", x, y);
    y += 9;
    doc.setFontSize(11); doc.setTextColor(34, 34, 34);
    doc.setFont("helvetica", "normal");
    doc.text("Nº: " + numPres + "-G", x, y);
    doc.text("Fecha: " + f, x + 90, y);
    y += 7;
    doc.setFont("helvetica", "bold");
    doc.text("Cliente: " + cliente, x, y);
    y += 10;

    // Cabecera tabla
    doc.setFillColor(26, 58, 92);
    doc.rect(x, y - 5, ancho, 8, "F");
    doc.setTextColor(255, 255, 255); doc.setFontSize(11);
    doc.text("Servicio", x + 2, y);
    doc.text("Importe", x + ancho - 2, y, { align: "right" });
    y += 6;
    doc.setTextColor(34, 34, 34); doc.setFont("helvetica", "normal");

    partidas.forEach(function (p) {
      if (y > 250) { doc.addPage(); y = 25; }
      var lineas = doc.splitTextToSize(p.concepto, 120);
      doc.text(lineas, x + 2, y);
      doc.text(eurPdf(p.importe), x + ancho - 2, y, { align: "right" });
      y += lineas.length * 5 + 3;
      doc.setDrawColor(220, 220, 220);
      doc.line(x, y - 3, x + ancho, y - 3);
    });

    y += 6;
    var xt = x + 100, xv = x + ancho - 2;
    doc.text("Subtotal:", xt, y); doc.text(eurPdf(sub), xv, y, { align: "right" }); y += 7;
    doc.text("IVA (21%):", xt, y); doc.text(eurPdf(iva), xv, y, { align: "right" }); y += 8;
    doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(26, 58, 92);
    doc.text("TOTAL:", xt, y); doc.text(eurPdf(total), xv, y, { align: "right" });
    y += 14;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(120, 120, 120);
    doc.text("Presupuesto válido durante 30 días. Precios con IVA incluido en el total.", x, y);

    ultimoNombrePdf = "presupuesto-" + cliente.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + numPres + ".pdf";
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
    $("a-web").value = ajustes.web;
    var cont = $("tarifas-edit");
    cont.innerHTML = "";
    ajustes.tarifas.forEach(function (t, i) {
      var fila = document.createElement("div");
      fila.className = "partida";
      var ci = document.createElement("input");
      ci.className = "concepto"; ci.value = t.nombre; ci.dataset.i = i;
      var ii = document.createElement("input");
      ii.className = "importe"; ii.type = "number"; ii.value = t.precio; ii.dataset.i = i;
      var x = document.createElement("button");
      x.className = "borrar"; x.type = "button"; x.textContent = "✕";
      x.addEventListener("click", function () { fila.remove(); });
      fila.appendChild(ci); fila.appendChild(ii); fila.appendChild(x);
      cont.appendChild(fila);
    });
  }
  $("btn-tarifa").addEventListener("click", function () {
    var cont = $("tarifas-edit");
    var fila = document.createElement("div");
    fila.className = "partida";
    var ci = document.createElement("input");
    ci.className = "concepto"; ci.placeholder = "Nombre de la tarifa";
    var ii = document.createElement("input");
    ii.className = "importe"; ii.type = "number"; ii.placeholder = "€";
    var x = document.createElement("button");
    x.className = "borrar"; x.type = "button"; x.textContent = "✕";
    x.addEventListener("click", function () { fila.remove(); });
    fila.appendChild(ci); fila.appendChild(ii); fila.appendChild(x);
    cont.appendChild(fila);
  });
  $("btn-guardar").addEventListener("click", function () {
    ajustes.costeKm = num("a-costekm") || DEFECTO.costeKm;
    ajustes.costeHora = num("a-costehora") || DEFECTO.costeHora;
    ajustes.margen = num("a-margen");
    ajustes.empresa = $("a-empresa").value.trim();
    ajustes.nif = $("a-nif").value.trim();
    ajustes.direccion = $("a-direccion").value.trim();
    ajustes.telefono = $("a-telefono").value.trim();
    ajustes.email = $("a-email").value.trim();
    ajustes.web = $("a-web").value.trim();
    var tarifas = [];
    $("tarifas-edit").querySelectorAll(".partida").forEach(function (f) {
      var n = f.querySelector(".concepto").value.trim();
      var p = parseFloat((f.querySelector(".importe").value || "").replace(",", "."));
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
  pintarChips();
  pintarAjustes();
  agregarPartida("", null);
  recalcular();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();
