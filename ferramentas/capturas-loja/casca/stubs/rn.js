// react-native no navegador. O Touchable saiu do react-native-web 0.22, mas o
// react-native-svg ainda pede o Mixin dele: aqui ninguém toca, então é vazio.
export * from 'react-native-web';
const nada = () => false;
export const Touchable = { Mixin: {
  touchableHandleStartShouldSetResponder: nada, touchableHandleResponderTerminationRequest: () => true,
  touchableHandleResponderGrant: nada, touchableHandleResponderMove: nada, touchableHandleResponderRelease: nada,
  touchableHandleResponderTerminate: nada, touchableGetInitialState: () => ({ touchable: {} }),
} };
