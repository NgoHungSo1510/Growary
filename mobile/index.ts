import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';

import App from './App';

if (Platform.OS === 'android') {
    try {
        // Lazy require + type assertion để tránh crash TurboModuleRegistry khi chạy trên Expo Go
        const { registerWidgetTaskHandler } =
            require('react-native-android-widget') as typeof import('react-native-android-widget');
        // Lazy require đồng bộ với guard trên để chỉ load widget tree khi có native Android runtime
        const { widgetTaskHandler } =
            require('./src/components/widget/widgetTaskHandler') as typeof import('./src/components/widget/widgetTaskHandler');
        registerWidgetTaskHandler(widgetTaskHandler);
    } catch {
        // Bỏ qua an toàn trên Expo Go khi native module chưa được link
    }
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
