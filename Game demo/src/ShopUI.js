export class ShopUI {
  constructor(rootElement, callbacks = {}) {
    this.rootElement = rootElement;
    this.callbacks = callbacks;
    this.activeTab = 'skins';
    this.data = null;
    this.createUI();
  }

  show(data) {
    this.data = data;
    this.panel.hidden = false;
    this.render();
  }

  hide() {
    this.panel.hidden = true;
  }

  update(data) {
    this.data = data;
    if (!this.panel.hidden) {
      this.render();
    }
  }

  setMessage(message) {
    this.message.textContent = message;
    this.message.hidden = !message;
  }

  createUI() {
    this.panel = document.createElement('section');
    this.panel.className = 'shop-panel';
    this.panel.hidden = true;
    this.panel.innerHTML = `
      <div class="shop-header">
        <div>
          <p class="eyebrow">Hangar Shop</p>
          <h2>Customize</h2>
        </div>
        <button class="text-button" type="button" data-shop-action="close">Close</button>
      </div>
      <div class="shop-balance"><span>Total Crystals</span><strong data-shop-total>0</strong></div>
      <div class="shop-tabs" role="tablist">
        <button type="button" class="tab-button active" data-shop-tab="skins">Skins</button>
        <button type="button" class="tab-button" data-shop-tab="trails">Trails</button>
      </div>
      <p class="shop-message" data-shop-message hidden></p>
      <div class="shop-grid" data-shop-grid></div>
      <button class="danger-button" type="button" data-shop-action="reset">Reset Progress</button>
    `;

    this.rootElement.appendChild(this.panel);
    this.totalValue = this.panel.querySelector('[data-shop-total]');
    this.grid = this.panel.querySelector('[data-shop-grid]');
    this.message = this.panel.querySelector('[data-shop-message]');

    this.panel.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-shop-tab]');
      const action = event.target.closest('[data-shop-action]');

      if (tab) {
        this.activeTab = tab.dataset.shopTab;
        this.render();
        return;
      }

      if (!action) return;

      const { shopAction, type, id } = action.dataset;

      if (shopAction === 'close') {
        this.callbacks.onClose?.();
      }

      if (shopAction === 'buy') {
        this.callbacks.onBuy?.(type, id);
      }

      if (shopAction === 'equip') {
        this.callbacks.onEquip?.(type, id);
      }

      if (shopAction === 'reset' && window.confirm('Reset all Skyline Rush progress?')) {
        this.callbacks.onReset?.();
      }
    });
  }

  render() {
    if (!this.data) return;

    this.totalValue.textContent = this.data.totalCrystals.toLocaleString();
    this.panel.querySelectorAll('[data-shop-tab]').forEach((button) => {
      button.classList.toggle('active', button.dataset.shopTab === this.activeTab);
    });

    const type = this.activeTab === 'skins' ? 'skin' : 'trail';
    const items = this.activeTab === 'skins' ? this.data.skins : this.data.trails;

    this.grid.innerHTML = items.map((item) => this.renderItem(item, type)).join('');
  }

  renderItem(item, type) {
    const swatchStyle = type === 'skin'
      ? `--swatch-a: #${item.colors.body.toString(16).padStart(6, '0')}; --swatch-b: #${item.colors.wing.toString(16).padStart(6, '0')}; --swatch-c: #${item.colors.accent.toString(16).padStart(6, '0')};`
      : `--swatch-a: #${item.color.toString(16).padStart(6, '0')}; --swatch-b: #${item.secondary.toString(16).padStart(6, '0')}; --swatch-c: #ffffff;`;
    const label = item.equipped ? 'Equipped' : item.unlocked ? 'Equip' : `Buy ${item.cost}`;
    const action = item.equipped ? 'equipped' : item.unlocked ? 'equip' : 'buy';

    return `
      <article class="shop-card ${item.equipped ? 'equipped' : ''}">
        <div class="shop-swatch" style="${swatchStyle}"></div>
        <div class="shop-card-body">
          <h3>${item.name}</h3>
          <p>${item.description}</p>
        </div>
        <button
          class="shop-action"
          type="button"
          data-shop-action="${action}"
          data-type="${type}"
          data-id="${item.id}"
          ${item.equipped ? 'disabled' : ''}
        >${label}</button>
      </article>
    `;
  }
}
