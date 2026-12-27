import { describe, expect, it } from 'vitest';
import {
  fromLeafletLatLng,
  KARNATAKA_CENTER,
  toLeafletLatLng,
} from '../src/components/LocationMapPicker';

describe('LocationMapPicker coordinate mapping', () => {
  it('maps named { latitude, longitude } to Leaflet [latitude, longitude] tuple', () => {
    const tuple = toLeafletLatLng({ latitude: 12.9716, longitude: 77.5946 });
    expect(tuple).toEqual([12.9716, 77.5946]);
  });

  it('maps Leaflet { lat, lng } back to named { latitude, longitude } with 6 decimals', () => {
    const named = fromLeafletLatLng({ lat: 12.97161234, lng: 77.59469876 });
    expect(named).toEqual({ latitude: 12.971612, longitude: 77.594699 });
  });

  it('defaults Karnataka center inside India bounds', () => {
    const [lat, lng] = KARNATAKA_CENTER;
    expect(lat).toBeGreaterThan(11);
    expect(lat).toBeLessThan(19);
    expect(lng).toBeGreaterThan(74);
    expect(lng).toBeLessThan(79);
  });
});
