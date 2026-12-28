// No iPhone de 6,7": 59 pt em cima (relógio) e 34 embaixo (traço de início).
// No Android (index.html?so=android) a página diz as dela antes de a casca
// carregar: faixa de 32 em cima e 24 embaixo (navegação por gesto).
export const MARGENS = (typeof window !== 'undefined' && window.__margens) || { top: 59, bottom: 34, left: 0, right: 0 };
export const useSafeAreaInsets = () => MARGENS;
export const SafeAreaProvider = ({ children }) => children;
export const SafeAreaView = ({ children }) => children;
