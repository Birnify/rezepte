/** Der Text, wie er bei der Portionszahl des Rezepts dasteht: `{120}` wird 120, `{=2}` wird 2. */
export const ohneKlammern = (text) => text.replace(/\{=?([^{}]*)\}/g, '$1');
