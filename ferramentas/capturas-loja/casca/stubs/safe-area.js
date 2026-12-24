// No iPhone de 6,7": 59 pt em cima (relógio) e 34 embaixo (traço de início).
export const MARGENS = { top: 59, bottom: 34, left: 0, right: 0 };
export const useSafeAreaInsets = () => MARGENS;
export const SafeAreaProvider = ({ children }) => children;
export const SafeAreaView = ({ children }) => children;
