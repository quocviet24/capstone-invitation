import { asset } from '../invitation/InvitationCard';
import inventory from '../../scripts/assets.generated.json';
import './assets.css';

export default function AssetPreview() {
  return (
    <main className="asset-preview">
      <header>
        <h1>Tài nguyên tách từ Canva</h1>
        <a href="#/">Xem thiệp</a>
      </header>
      <ul>
        {inventory.map((item) => (
          <li key={item.file}>
            <div className="asset-sample">
              <img src={asset(item.file)} alt="" loading="lazy" />
            </div>
            <h2>{item.file}</h2>
            <dl>
              <dt>Kích thước</dt>
              <dd>
                {item.width} × {item.height}
              </dd>
              <dt>Dung lượng</dt>
              <dd>{item.bytes.toLocaleString('vi-VN')} B</dd>
              <dt>Nguồn</dt>
              <dd>Canva trang {item.page}, SVG</dd>
              <dt>Trong suốt</dt>
              <dd>{item.transparent ? 'Có' : 'Không'}</dd>
              <dt>Vị trí</dt>
              <dd>{item.purpose}</dd>
            </dl>
          </li>
        ))}
      </ul>
    </main>
  );
}
