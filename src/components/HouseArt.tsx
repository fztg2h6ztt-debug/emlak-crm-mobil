import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import type { Listing } from '../data/types';
import { colors, typeHue, isDark } from '../theme';

/** İlanın fotoğrafı; yoksa veya açılamazsa emlak tipine göre çizilmiş bir görsel. */
export function ListingPhoto({ listing, height }: { listing: Listing; height: number }) {
  const [broken, setBroken] = useState(false);
  if (listing.photo && !broken) {
    return <Image source={{ uri: listing.photo }} style={[st.img, { height }]} onError={() => setBroken(true)} accessibilityIgnoresInvertColors />;
  }
  return (
    <View style={{ height }}>
      <HouseArt type={listing.type} />
    </View>
  );
}

function HouseArt({ type }: { type: string }) {
  const hue = typeHue[type] ?? colors.brick;
  if (type === 'Arsa') {
    return (
      <Svg width="100%" height="100%" viewBox="0 0 320 200" preserveAspectRatio="xMidYMax slice">
        <Rect width={320} height={200} fill={isDark ? '#122033' : '#DFE8D6'} />
        <Path d="M0 130 Q160 100 320 130 V200 H0Z" fill={colors.grass} />
        <Path d="M60 175 L120 120 L250 125 L280 180Z" fill="none" stroke={hue} strokeWidth={3} strokeDasharray="8 6" />
        {[[60, 175], [120, 120], [250, 125], [280, 180]].map(([x, y]) => (
          <Circle key={x} cx={x} cy={y} r={5} fill={hue} />
        ))}
      </Svg>
    );
  }
  if (type === 'Daire' || type === 'Rezidans' || type === 'İşyeri') {
    const wins = [];
    for (let r = 0; r < 6; r++)
      for (let c = 0; c < 4; c++)
        wins.push(<Rect key={`${r}-${c}`} x={112 + c * 25} y={40 + r * 24} width={14} height={14} fill={(r * 4 + c) % 5 === 1 ? colors.window : colors.wall} />);
    return (
      <Svg width="100%" height="100%" viewBox="0 0 320 200" preserveAspectRatio="xMidYMax slice">
        <Rect width={320} height={200} fill={isDark ? '#101A2E' : '#E9E3D9'} />
        <Rect x={30} y={80} width={60} height={120} fill={isDark ? '#1C2944' : '#CFC7BB'} />
        <Rect x={230} y={60} width={70} height={140} fill={isDark ? '#1C2944' : '#CFC7BB'} />
        <Rect x={100} y={26} width={120} height={174} fill={hue} />
        <Rect x={200} y={26} width={20} height={174} fill="#000" opacity={0.12} />
        {wins}
        <Rect x={0} y={192} width={320} height={8} fill={isDark ? '#2A3656' : '#8D867C'} />
      </Svg>
    );
  }
  return (
    <Svg width="100%" height="100%" viewBox="0 0 320 200" preserveAspectRatio="xMidYMax slice">
      <Rect width={320} height={200} fill={colors.sky} />
      <Ellipse cx={60} cy={190} rx={90} ry={30} fill={colors.grass} />
      <Ellipse cx={280} cy={195} rx={90} ry={28} fill={colors.grass} />
      <Rect x={90} y={96} width={150} height={96} fill={colors.wall} />
      <Rect x={200} y={96} width={40} height={96} fill="#000" opacity={0.06} />
      <Path d="M76 100 L165 40 L254 100Z" fill={hue} />
      <Path d="M165 40 L254 100 H226Z" fill="#000" opacity={0.12} />
      <Rect x={150} y={140} width={30} height={52} fill="#4A3A2C" />
      <Rect x={104} y={118} width={30} height={26} fill={colors.window} />
      <Rect x={196} y={118} width={30} height={26} fill={colors.window} />
      <Circle cx={40} cy={150} r={26} fill="#6F9460" />
      <Rect x={37} y={160} width={6} height={32} fill="#4A3A2C" />
    </Svg>
  );
}

const st = StyleSheet.create({ img: { width: '100%', resizeMode: 'cover' } });
