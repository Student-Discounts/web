// Minimal browser SDK for deterministic map interactions.
class Listener { constructor(events) { this.events = events; } }
class Marker {
  constructor(props, element) { this.element = element; this.update(props); }
  update({coordinates}) { this.element.dataset.point = coordinates.join(','); }
}
class MapView {
  zoomRange = { min: 0, max: 21 };
  constructor(el, {location}) {
    this.el = el;
    this.setLocation(location);
    this.click = () => this.events.onClick(null, {coordinates:[30.4,59.9]});
    el.addEventListener('click', this.click);
  }
  setLocation({zoom, center}) {
    this.zoom = zoom;
    if (center) this.center = center;
    this.bounds = [[30, 60], [30 + this.el.clientWidth * 360 / (256 * 2 ** zoom), 59]];
    for (let i = 0; i < 4; i++) this.events?.onUpdate({mapInAction: true});
    this.events?.onUpdate({mapInAction: false});
    this.events?.onActionEnd();
    this.events?.onResize();
  }
  addChild(child) {
    if (child instanceof Listener) this.events = child.events;
    if (child instanceof Marker) {
      child.element.style.left = child.element.style.top = '50%';
      this.el.append(child.element);
    }
  }
  removeChild(child) { child.element.remove(); }
  destroy() {
    this.el.removeEventListener('click', this.click);
    this.el.replaceChildren();
  }
}
window.ymaps3 = {
  ready: Promise.resolve(), YMap: MapView, YMapListener: Listener, YMapMarker: Marker,
  YMapDefaultFeaturesLayer: class {}, YMapDefaultSchemeLayer: class {}
};
