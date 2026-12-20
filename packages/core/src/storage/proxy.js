import {signal} from 'lowrender';

/** A map that triggers the effect on any change */
export function mapProxy() {
    let map = new Map();
    let version = signal(0);
    let counter = 0;
    let read = () => (version.value, map);
    return {
        get: key => read().get(key),
        has: key => read().has(key),
        set(key, value) {
            map.set(key, value);
            version.value = ++counter;
        },
        delete(key) {
            if (map.delete(key)) {
                version.value = ++counter;
            }
        },
        clear() {
            if (map.size) {
                map.clear();
                version.value = ++counter;
            }
        },
        get size() {
            return read().size;
        },
        [Symbol.iterator]: () => read()[Symbol.iterator]()
    };
}
