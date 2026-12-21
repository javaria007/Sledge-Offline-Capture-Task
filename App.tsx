import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { HomeScreen } from './src/HomeScreen';
import { startSync } from './src/sync';
import { colors } from './src/theme';

export default function App() {
  // Starts recovery, first sync, and all sync triggers. Returns a cleanup function.
  useEffect(() => startSync(), []);

  return (
    <SafeAreaProvider>
      {/* Light status-bar icons: the header behind them is dark green. */}
      <StatusBar style="dark" />
      <View style={styles.root}>
        <HomeScreen />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
});