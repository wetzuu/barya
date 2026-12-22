import { state, normalize, replaceState, undoPoint } from './store.js';
import { escapeHtml, pad2 } from './format.js';
import { $, closeSheet, openSheet, toast } from './ui.js';

const BACKUP_VERSION = 2;

function backupFileName() {
  const d = new Date();
  return `barya-backup-${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}.json`;
}

const backupJson = () =>
  JSON.stringify(
    {
      app: 'barya',
      version: BACKUP_VERSION,
      currency: 'PHP',
      exported: new Date().toISOString(),
      data: { goals: state.goals, cuts: state.cuts, tx: state.tx },
    },
    null,
    1,
  );

function downloadFile(name, contents) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

async function exportBackup() {
  const json = backupJson();
  const name = backupFileName();

  // Inside the Android app: native "Save to…" dialog.
  if (window.BaryaAndroid) {
    window.baryaSaved = (result) =>
      toast(result === 'saved' ? 'Backup saved' : result === 'cancelled' ? 'Save cancelled' : "Couldn't save the file");
    window.BaryaAndroid.saveFile(name, json);
    return;
  }

  // Phones: the share sheet lets people send it to Drive, Messenger, Files...
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare) {
    try {
      const file = new File([json], name, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Barya backup' });
        toast('Backup ready');
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }

  downloadFile(name, json);
  toast('Backup saved as ' + name);
}

function confirmImport(text) {
  let parsed;
  let data;
  try {
    parsed = JSON.parse(text);
    data = normalize(parsed?.data || parsed);
  } catch {
    toast("That file isn't a Barya backup");
    return;
  }

  const exported = parsed?.exported && !isNaN(new Date(parsed.exported)) ? new Date(parsed.exported) : null;
  const from = exported
    ? ` from <b>${escapeHtml(exported.toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }))}</b>`
    : '';
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  openSheet(
    `<h2>Replace your data?</h2>
    <p class="mut">This backup${from} has ${count(data.tx.length, 'transaction')}, ${count(data.goals.length, 'savings goal')}
      and ${count(data.cuts.length, 'shortcut')}. It replaces everything on this device. You can undo right after.</p>
    <div class="acts" style="margin-top:18px">
      <button class="btn ghost" id="aN">Cancel</button>
      <button class="btn pri" id="aY">Import</button>
    </div>`,
    () => {
      $('aN').onclick = closeSheet;
      $('aY').onclick = () => {
        const undo = undoPoint();
        closeSheet();
        replaceState(data);
        toast('Backup imported', undo);
      };
    },
  );
}

function openImport() {
  openSheet(
    `<h2>Import a backup</h2>
    <p class="mut sm" style="margin:-6px 0 14px">Pick a Barya .json file, or paste its contents below. Backups from older versions of Barya work too.</p>
    <button class="btn pri wide" id="pick">Choose .json file</button>
    <textarea id="pst" class="paste" rows="5" placeholder="…or paste backup text here"></textarea>
    <button class="btn ghost wide" id="useP" style="margin-top:10px">Import pasted text</button>`,
    () => {
      $('pick').onclick = () => $('impFile').click();
      $('useP').onclick = () => {
        const text = $('pst').value.trim();
        if (text) confirmImport(text);
        else toast('Paste the backup text first');
      };
    },
  );
}

export function initBackup() {
  $('exp').onclick = exportBackup;
  $('imp').onclick = openImport;
  $('impFile').onchange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      confirmImport(await file.text());
    } catch {
      toast("Couldn't read that file");
    }
  };
}
