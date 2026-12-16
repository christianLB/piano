export default function HandsPanel({ channels, settings, onChange, disabled, legacyChannel, onLegacyChannel }) {
  const update = patch => onChange({ ...settings, ...patch });
  return <div className="hands-settings">
    <p className="panel-intro">Elegí qué tocás vos y qué querés escuchar. La otra mano puede acompañarte mientras practicás.</p>
    <div className="mix-presets">
      <button disabled={disabled} onClick={() => update({ guide: 100, accompaniment: 0, other: 0 })}>Escuchar mi parte</button>
      <button disabled={disabled || settings.mode === 'both'} onClick={() => update({ guide: 0, accompaniment: 100, other: 0 })}>Yo toco · la otra acompaña</button>
    </div>
    {[['guide','Guía de mi parte'],['accompaniment','Acompañamiento de la otra mano'],['other','Otras partes · voz, instrumentos']].map(([key,label]) =>
      <label className="mix-slider" key={key}><span>{label}<output>{settings[key]}%</output></span>
        <input aria-label={label} type="range" min="0" max="100" step="5" value={settings[key]} disabled={disabled || (key === 'accompaniment' && settings.mode === 'both')} onChange={event => update({[key]: Number(event.target.value)})} />
      </label>)}
    <label className="check-line"><input type="checkbox" checked={settings.dim} onChange={event => update({dim:event.target.checked})} /> Atenuar la mano que no practico</label>
    <div className="mapping-heading"><h3>Asignación de manos</h3><span>Se guarda con esta obra</span></div>
    <p className="muted">Revisá la asignación si la edición usa cruces de pentagrama. Las notas siguen el pentagrama indicado en el archivo.</p>
    {channels.map(channel => <label className="mapping-row" key={channel.id}>
      <span>{channel.name}<small>Pentagrama {channel.staff}</small></span>
      <select aria-label={`Mano de ${channel.name}, pentagrama ${channel.staff}`} value={settings.mapping[channel.id] || 'other'} disabled={disabled}
        onChange={event => update({mapping:{...settings.mapping,[channel.id]:event.target.value},mode:'both'})}>
        <option value="right">Derecha</option><option value="left">Izquierda</option><option value="other">Otra parte</option>
      </select>
    </label>)}
    <details className="advanced-listen"><summary>Escuchar un pentagrama concreto</summary>
      <label>Escuchar<select aria-label="Escuchar pentagrama" value={legacyChannel} disabled={disabled} onChange={event => onLegacyChannel(event.target.value)}>
        <option value="all">Usar mezcla de manos</option>{channels.map(channel => <option key={channel.id} value={channel.id}>{channel.name} · pentagrama {channel.staff}</option>)}
      </select></label>
      <p className="muted">Esta escucha individual sustituye temporalmente la mezcla de manos.</p>
    </details>
  </div>;
}
