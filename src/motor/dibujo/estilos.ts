import { Estilo } from './base';
import { cianotipia } from './cianotipia';
import { noche } from './noche';
import { papel } from './papel';

export const ESTILOS: Estilo[] = [noche, cianotipia, papel];

/** Color del trazo: las de México tienen uno propio; las demás, el de su continente. */
const PROPIOS: Record<string, string> = {
  maya: '#6cc5c1', aztec: '#e58b6b', seri: '#8fb8e8', huave: '#f0b889', kumiai: '#d9c274', raramuri: '#e79aa6', tepehuana: '#b7cf8a',
};
const CONTINENTES: Record<string, string> = { América: '#e6bd7c', Asia: '#e79c8b', Europa: '#a9c3e4', Oceanía: '#86ccb9', África: '#dfae62' };
export const colorCultura = (id: string, continente: string): string => PROPIOS[id] ?? CONTINENTES[continente] ?? '#e8e2d4';
