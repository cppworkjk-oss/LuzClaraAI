import { useEffect, useState } from "react";

// Ventanilla de medidor con rodillos de dígitos. Los decimales van en ámbar oscuro,
// como la última rueda de los medidores electromecánicos.
export default function Medidor({ valor, decimales = 0, minEnteros = 1, tamano = "text-4xl", etiqueta }) {
  const [listo, setListo] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setListo(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const seguro = Number.isFinite(valor) ? Math.max(0, valor) : 0;
  const [ent, dec = ""] = seguro.toFixed(decimales).split(".");
  const enteros = ent.padStart(minEnteros, "0");

  return (
    <span className={`medidor ${tamano}`} role="img" aria-label={etiqueta}>
      {[...enteros].map((d, i) => <Rueda key={`e${i}`} digito={+d} listo={listo} />)}
      {decimales > 0 && <span className="medidor-digito sep" aria-hidden>.</span>}
      {[...dec].map((d, i) => <Rueda key={`d${i}`} digito={+d} listo={listo} decimal />)}
    </span>
  );
}

function Rueda({ digito, listo, decimal }) {
  return (
    <span className={`medidor-digito ${decimal ? "dec" : ""}`} aria-hidden>
      <span style={{ height: "1em", overflow: "hidden", display: "block" }}>
        <span className="rodillo" style={{ transform: `translateY(-${listo ? digito : 0}em)` }}>
          {Array.from({ length: 10 }, (_, k) => (
            <span key={k} style={{ display: "block", height: "1em", lineHeight: 1 }}>{k}</span>
          ))}
        </span>
      </span>
    </span>
  );
}
