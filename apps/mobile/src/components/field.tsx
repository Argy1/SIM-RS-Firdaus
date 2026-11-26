/** Kolom isian Material (outlined) dengan teks bantuan atau galat di bawahnya. */
import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';
import { FONT, useWarna } from '@/lib/tema';

type Props = Omit<ComponentProps<typeof TextInput>, 'mode' | 'error'> & { bantu?: string; galat?: string | null; besar?: boolean };

export function Field({ bantu, galat, besar, style, ...p }: Props) {
  const w = useWarna();
  return (
    <View>
      <TextInput
        mode="outlined"
        {...p}
        error={!!galat}
        outlineStyle={{ borderRadius: 6, borderWidth: galat ? 2 : 1.5 }}
        outlineColor={w.outline}
        activeOutlineColor={w.primer}
        textColor={w.tinta}
        style={[{ backgroundColor: w.kertas, fontFamily: FONT[besar ? 800 : 500], fontSize: besar ? 24 : 16, letterSpacing: besar ? 8 : 0 }, style]}
        contentStyle={{ fontFamily: FONT[besar ? 800 : 500] }}
      />
      {(galat || bantu) && (
        <HelperText type={galat ? 'error' : 'info'} visible style={{ fontFamily: FONT[galat ? 700 : 500], fontSize: 13, color: galat ? w.merah : w.tinta3 }}>
          {galat ?? bantu}
        </HelperText>
      )}
    </View>
  );
}
