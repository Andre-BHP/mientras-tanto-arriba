/** Deja que el navegador pinte y atienda toques: sigue después del próximo cuadro. Con la pestaña oculta no hay cuadros, por eso el tope. */
export const otroCuadro = (): Promise<void> =>
  new Promise((ok) => {
    const tope = setTimeout(ok, 120);
    requestAnimationFrame(() => {
      clearTimeout(tope);
      setTimeout(ok);
    });
  });

/** Parte un trabajo largo: sigue en otra tarea, sin esperar a que haya cuadro. */
export const otraTarea = (): Promise<void> => new Promise((ok) => setTimeout(ok));
