/**
 * Asks for a name inside the page, in place of the browser's `prompt` (SPEC §7). Resolves
 * with the trimmed name, or `undefined` if the owner cancels.
 */
export function askName(title: string, initial = ''): Promise<string | undefined> {
  const dialog = document.createElement('dialog');
  dialog.className = 'ask';
  dialog.innerHTML = `
    <form method="dialog">
      <h2></h2>
      <label>Name<input type="text" name="name" maxlength="60" required autocomplete="off"></label>
      <div class="btns">
        <button type="submit" value="save" class="primary">Save</button>
        <button type="button" value="cancel">Cancel</button>
      </div>
    </form>`;
  const heading = dialog.querySelector('h2');
  const field = dialog.querySelector('input');
  const cancel = dialog.querySelector('button[value="cancel"]');
  if (!heading || !field || !cancel) throw new Error('The name box is incomplete.');
  heading.textContent = title;
  field.value = initial;
  document.body.append(dialog);

  return new Promise((resolve) => {
    let answer: string | undefined;
    dialog.querySelector('form')?.addEventListener('submit', () => {
      const name = field.value.trim();
      answer = name === '' ? undefined : name;
    });
    cancel.addEventListener('click', () => dialog.close());
    // Escape, Cancel and Save all end up here.
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(answer);
    });
    dialog.showModal();
    field.select();
  });
}
