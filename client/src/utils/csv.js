// Turns rows into CSV text. columns = [{ header: 'Name', get: (row) => row.name }]
export function toCsv(rows, columns) {
  const cell = (value) => {
    let s = value === null || value === undefined ? '' : String(value);
    if (/^[=+@]/.test(s)) s = "'" + s;   // stops spreadsheets from running text as a formula
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const lines = [columns.map((c) => cell(c.header)).join(',')];
  rows.forEach((row) => lines.push(columns.map((c) => cell(c.get(row))).join(',')));
  return lines.join('\r\n');
}

// Saves text as a file on the user's computer
export function downloadFile(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}