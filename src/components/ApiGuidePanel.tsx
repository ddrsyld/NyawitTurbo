import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { CROP_SPECS, EntityType } from '../game/types';

interface ApiGuidePanelProps {
  onInsertSnippet: (snippet: string) => void;
}

interface ApiDocItem {
  signature: string;
  summary: string;
  example: string;
}

const DRONE_COMMANDS: ApiDocItem[] = [
  {
    signature: 'move(arah)',
    summary:
      'Menggerakkan drone 1 petak ke arah North, South, East, atau West (mendukung alias Utara, Selatan, Timur, Barat).',
    example: 'move(North)\nmove(East)',
  },
  {
    signature: 'harvest()',
    summary:
      'Memanen tanaman pada petak di bawah drone jika sudah matang. Mengembalikan True jika berhasil.',
    example: 'if can_harvest():\n    harvest()',
  },
  {
    signature: 'can_harvest()',
    summary: 'Mengembalikan True apabila tanaman di petak saat ini sudah siap panen.',
    example: 'if can_harvest():\n    harvest()',
  },
  {
    signature: 'till()',
    summary:
      'Membajak tanah antara Grounds.Semak dan Grounds.TanahGembur. Wajib sebelum menanam Sawit Tenera, Sawit Unggul, atau Biogas.',
    example: 'if get_ground_type() != Grounds.TanahGembur:\n    till()',
  },
  {
    signature: 'plant(entitas)',
    summary:
      'Menanam varietas dari Entities.* pada petak saat ini jika varietas sudah terbuka dan stok mencukupi.',
    example: 'plant(Entities.SawitTenera)',
  },
  {
    signature: 'use_water()',
    summary:
      'Menyiram petak di bawah drone agar kelembaban naik dan pohon sawit tumbuh hingga 2.5x lebih cepat.',
    example: 'if get_water() < 0.5:\n    use_water()',
  },
];

const SENSOR_COMMANDS: ApiDocItem[] = [
  {
    signature: 'get_pos_x() / get_pos_y()',
    summary: 'Membaca koordinat X (Barat ke Timur) dan Y (Selatan ke Utara) drone saat ini.',
    example: 'x = get_pos_x()\ny = get_pos_y()\nprint(x, y)',
  },
  {
    signature: 'get_world_size()',
    summary: 'Membaca lebar sisi kebun N (misalnya 3 untuk kebun 3x3).',
    example: 'for i in range(get_world_size()):\n    move(North)',
  },
  {
    signature: 'get_entity_type()',
    summary: 'Membaca jenis tanaman di petak saat ini atau None jika tanah masih kosong.',
    example: 'if get_entity_type() == None:\n    plant(Entities.SawitTenera)',
  },
  {
    signature: 'get_ground_type()',
    summary: 'Membaca jenis tanah saat ini: Grounds.Semak atau Grounds.TanahGembur.',
    example: 'if get_ground_type() == Grounds.Semak:\n    till()',
  },
  {
    signature: 'num_items(item)',
    summary: 'Membaca jumlah stok hasil panen tertentu di gudang kebun.',
    example: 'if num_items(Items.TBS) >= 2:\n    plant(Entities.SawitUnggul)',
  },
  {
    signature: 'get_water() / do_a_flip() / clear()',
    summary:
      'get_water() membaca kelembaban (0.0–1.0). do_a_flip() memutar drone di udara. clear() mereset lahan.',
    example: 'if get_water() < 0.3:\n    use_water()',
  },
];

export const ApiGuidePanel: React.FC<ApiGuidePanelProps> = ({ onInsertSnippet }) => {
  const [copiedSig, setCopiedSig] = useState<string | null>(null);

  const handleUseSnippet = (sig: string, code: string) => {
    onInsertSnippet(code);
    setCopiedSig(sig);
    setTimeout(() => setCopiedSig((prev) => (prev === sig ? null : prev)), 1400);
  };

  return (
    <div className="h-full overflow-y-auto ide-scroll bg-[#dce8dc] px-6 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl p-5 shadow-[0_3px_0_#c6b497]">
          <h2 className="font-display text-2xl font-bold text-[#2c251d]">
            Buku Saku Mandor Sawit
          </h2>
          <p className="text-sm text-[#5c4d3c] mt-1">
            Pakai perintah mirip Python (<code className="font-mono text-[#b45309]">while</code>,{' '}
            <code className="font-mono text-[#b45309]">for</code>,{' '}
            <code className="font-mono text-[#b45309]">if/elif/else</code>,{' '}
            <code className="font-mono text-[#b45309]">def</code>) untuk mengatur drone berkebun otomatis.
          </p>
        </div>

        {/* Constants Reference */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl p-4 space-y-2 shadow-[0_3px_0_#c6b497]">
            <h3 className="font-display text-sm font-bold text-[#b45309]">Arah &amp; Tanah</h3>
            <div className="font-mono text-xs text-[#2c251d] space-y-1">
              <div>North, South, East, West</div>
              <div className="text-[#786855]">Alias: Utara, Selatan, Timur, Barat</div>
              <div className="pt-1 text-[#15803d] font-medium">Grounds.Semak</div>
              <div className="text-[#15803d] font-medium">Grounds.TanahGembur</div>
            </div>
          </div>

          <div className="bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl p-4 space-y-2 shadow-[0_3px_0_#c6b497]">
            <h3 className="font-display text-sm font-bold text-[#b45309]">Entitas Tanaman</h3>
            <div className="font-mono text-xs text-[#15803d] font-medium space-y-1">
              <div>Entities.Rumput</div>
              <div>Entities.Kacangan</div>
              <div>Entities.SawitTenera</div>
              <div>Entities.SawitUnggul</div>
              <div>Entities.Biogas</div>
            </div>
          </div>

          <div className="bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl p-4 space-y-2 shadow-[0_3px_0_#c6b497]">
            <h3 className="font-display text-sm font-bold text-[#b45309]">Item Gudang</h3>
            <div className="font-mono text-xs text-[#9a3412] font-medium space-y-1">
              <div>Items.Biomassa</div>
              <div>Items.Pupuk</div>
              <div>Items.TBS</div>
              <div>Items.CPO</div>
              <div>Items.Energi</div>
            </div>
          </div>
        </section>

        {/* Actions */}
        <section className="space-y-3">
          <h3 className="font-display text-lg font-bold text-[#2c251d]">Perintah Drone</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DRONE_COMMANDS.map((cmd) => (
              <div
                key={cmd.signature}
                className="bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl p-4 shadow-[0_3px_0_#c6b497] flex flex-col justify-between gap-3"
              >
                <div>
                  <code className="font-mono text-sm font-bold text-[#b45309]">
                    {cmd.signature}
                  </code>
                  <p className="text-xs text-[#5c4d3c] mt-1.5 leading-relaxed">{cmd.summary}</p>
                </div>
                <div className="bg-[#25211c] rounded-xl p-3 flex items-start justify-between gap-2">
                  <pre className="font-mono text-xs text-[#fde68a] whitespace-pre-wrap">
                    {cmd.example}
                  </pre>
                  <button
                    type="button"
                    onClick={() => handleUseSnippet(cmd.signature, cmd.example)}
                    className="text-xs font-medium text-[#2c251d] bg-[#f3ebd8] hover:bg-[#fde68a] transition-colors shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg whitespace-nowrap"
                  >
                    {copiedSig === cmd.signature ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803d]" />
                        <span>Ditambahkan</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Pakai</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Sensors */}
        <section className="space-y-3">
          <h3 className="font-display text-lg font-bold text-[#2c251d]">
            Sensor Kebun &amp; Utilitas
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SENSOR_COMMANDS.map((cmd) => (
              <div
                key={cmd.signature}
                className="bg-[#fbf7ee] border-2 border-[#cbbba0] rounded-2xl p-4 shadow-[0_3px_0_#c6b497] flex flex-col justify-between gap-3"
              >
                <div>
                  <code className="font-mono text-sm font-bold text-[#15803d]">
                    {cmd.signature}
                  </code>
                  <p className="text-xs text-[#5c4d3c] mt-1.5 leading-relaxed">{cmd.summary}</p>
                </div>
                <div className="bg-[#25211c] rounded-xl p-3 flex items-start justify-between gap-2">
                  <pre className="font-mono text-xs text-[#e7efe9] whitespace-pre-wrap">
                    {cmd.example}
                  </pre>
                  <button
                    type="button"
                    onClick={() => handleUseSnippet(cmd.signature, cmd.example)}
                    className="text-xs font-medium text-[#2c251d] bg-[#f3ebd8] hover:bg-[#fde68a] transition-colors shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg whitespace-nowrap"
                  >
                    {copiedSig === cmd.signature ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803d]" />
                        <span>Ditambahkan</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Pakai</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Crop Economics Table */}
        <section className="space-y-3">
          <h3 className="font-display text-lg font-bold text-[#2c251d]">
            Catatan Ekonomi Tanaman
          </h3>
          <div className="overflow-x-auto border-2 border-[#cbbba0] rounded-2xl bg-[#fbf7ee] shadow-[0_3px_0_#c6b497]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f4ecda] text-[#5c4d3c] border-b-2 border-[#e4d9c3]">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Varietas</th>
                  <th className="py-2.5 px-4 font-semibold">Syarat Tanah</th>
                  <th className="py-2.5 px-4 font-semibold">Biaya Tanam</th>
                  <th className="py-2.5 px-4 font-semibold">Waktu Tumbuh</th>
                  <th className="py-2.5 px-4 font-semibold">Hasil Panen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe1cd] tabular-nums">
                {(Object.keys(CROP_SPECS) as EntityType[]).map((key) => {
                  const s = CROP_SPECS[key];
                  const costEntries = Object.entries(s.plantCost);
                  return (
                    <tr key={key} className="text-[#2c251d]">
                      <td className="py-2.5 px-4 font-semibold">{s.name}</td>
                      <td className="py-2.5 px-4 text-[#5c4d3c]">
                        {s.requiresSoil ? 'TanahGembur (till)' : 'Semak / Gembur'}
                      </td>
                      <td className="py-2.5 px-4 text-[#5c4d3c]">
                        {costEntries.length === 0
                          ? 'Gratis'
                          : costEntries.map(([item, amt]) => `${amt} ${item}`).join(' + ')}
                      </td>
                      <td className="py-2.5 px-4 text-[#5c4d3c]">{s.growSeconds} detik</td>
                      <td className="py-2.5 px-4 text-[#b45309] font-bold">
                        +{s.yieldAmount} {s.yieldItem}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
