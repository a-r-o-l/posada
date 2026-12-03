// Reconoce por el NOMBRE del archivo si una foto es un retrato o un grupo.
// Los retratos salen de la cámara con prefijo + número: "VBE-0456.JPG",
// "TYZ_0910.jpg", "TZA-1148-2.jpg", "BDS S-P0843.JPG", "VCE2-0110.jpg".
// Los grupos los nombramos nosotros: "7D 2026.jpg", "P4D BDS26.jpg",
// "M1A Divertida.jpg", "Naranja Sala completa 0990 2026.jpg".
// Se usa al subir fotos para marcarlas como grupo (después se puede
// destildar a mano en el panel).
const RETRATO =
  /^[A-Z]{2,4}\d?(?:[ _-]+[A-Z]{1,2})?[ _-]*[A-Z]?\d{1,5}(?:[ _-]\d{1,3})?$/i;
const PALABRAS_GRUPO = /grupo|divertid|sala|completa|juntos|formal/i;

export const pareceGrupo = (nombreArchivo: string): boolean => {
  const base = (nombreArchivo || "")
    .split(/[\\/]/)
    .pop()!
    .replace(/\.[a-z0-9]+$/i, "")
    .trim();
  if (!base) return false;
  if (PALABRAS_GRUPO.test(base)) return true;
  return !RETRATO.test(base);
};
