import React from 'react';
import { View } from 'react-native';
export const BlurView = ({ intensity, tint, style, children, ...r }) =>
  React.createElement(View, { ...r, style: [style, { backdropFilter: 'blur(' + Math.round((intensity || 50) / 4) + 'px)' }] }, children);
