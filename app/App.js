import React, { useState, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, Button, ActivityIndicator } from 'react-native';
import { withDatabase } from '@nozbe/watermelondb/DatabaseProvider';
import withObservables from '@nozbe/with-observables';
import { database } from './model/database';
import { sync } from './model/sync';
import NetInfo from '@react-native-community/netinfo';

// Component to display a single order
const OrderItem = ({ order, onDataChanged }) => {
  const getStatusName = (id) => {
    switch (id) {
      case 1: return 'Creada';
      case 2: return 'En camino';
      case 3: return 'Entregada';
      default: return 'Desconocido';
    }
  };

  const handleNextStatus = async () => {
    try {
      await database.write(async () => {
        let nextStatus = order.status_id + 1;
        if (nextStatus > 3) nextStatus = 1;
        await order.update((o) => {
          o.status_id = nextStatus;
        });
      });
      // Notify parent to trigger a sync
      onDataChanged();
    } catch (error) {
      console.error('Update failed:', error);
    }
  };

  return (
    <View style={styles.orderItem}>
      <View>
        <Text style={styles.orderId}>Order ID: {order.id.substring(0, 8)}...</Text>
        <Text>Status: {getStatusName(order.status_id)}</Text>
        <Text style={styles.date}>Delivery: {new Date(order.date_delivery).toLocaleDateString()}</Text>
      </View>
      <TouchableOpacity style={styles.button} onPress={handleNextStatus}>
        <Text style={styles.buttonText}>Change Status</Text>
      </TouchableOpacity>
    </View>
  );
};

// Make OrderItem reactive to changes in the order
const EnhanceOrder = withObservables(['order'], ({ order }) => ({
  order,
}))(OrderItem);

// Main Order List Component
const OrderList = ({ orders }) => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [isConnected, setIsConnected] = useState(true);

  // Core Sync Handler
  const handleSync = async (silent = false) => {
    if (!isConnected || isSyncing) return;

    if (!silent) setIsSyncing(true);
    try {
      await sync();
      console.log('Sync executed successfully');
    } catch (error) {
      if (!silent) console.error('Sync failed:', error);
    } finally {
      if (!silent) setIsSyncing(false);
    }
  };

  // 1. Initial Sync on App Start
  useEffect(() => {
    handleSync();
  }, [isConnected]); // Will trigger when first connected

  // 2. Connectivity Listeners & Auto-Sync on reconnection
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      const wasOffline = !isConnected;
      const isNowOnline = state.isConnected;
      setIsConnected(isNowOnline);

      if (wasOffline && isNowOnline) {
        console.log('Reconnected! Triggering sync...');
        handleSync();
      }
    });
    return () => unsubscribe();
  }, [isConnected]);

  // 3. Periodic Background Sync (Polling every 30 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      if (isConnected && !isSyncing) {
        console.log('Starting periodic sync...');
        handleSync(true); // Silent sync for background polling
      }
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [isConnected, isSyncing]);

  return (
    <View style={styles.container}>
      {!isConnected && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>Offline Mode - Changes will sync when online</Text>
        </View>
      )}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Orders (Offline-First)</Text>
          <Text style={styles.statusInfo}>
            Status: {isConnected ? '🟢 Online' : '🔴 Offline'}
          </Text>
        </View>
        {(isSyncing && !isConnected === false) ? (
          <ActivityIndicator size="small" color="#007AFF" />
        ) : (
          <Button
            title="Force Sync"
            onPress={() => handleSync()}
            disabled={!isConnected}
          />
        )}
      </View>
      <FlatList
        data={orders}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <EnhanceOrder
            order={item}
            onDataChanged={() => handleSync(true)} // 4. Sync after local write
          />
        )}
        contentContainerStyle={styles.list}
      />
      <StatusBar style="auto" />
    </View>
  );
};

// Enhance OrderList with data from database
const EnhanceOrderList = withObservables([], () => ({
  orders: database.get('orders').query().observe(),
}))(OrderList);

export default function App() {
  return <EnhanceOrderList />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingTop: 60,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  statusInfo: {
    fontSize: 12,
    color: '#666',
  },
  offlineBanner: {
    backgroundColor: '#FF3B30',
    padding: 10,
    alignItems: 'center',
  },
  offlineText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  list: {

    paddingHorizontal: 20,
  },
  orderItem: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1.41,
  },
  orderId: {
    fontWeight: 'bold',
    color: '#333',
  },
  date: {
    fontSize: 12,
    color: '#666',
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 10,
    borderRadius: 5,
  },
  buttonText: {
    color: '#fff',
    fontSize: 12,
  },
});
