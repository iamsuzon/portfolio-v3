// Unit tests never touch the network. Each suite installs its own fake.
globalThis.fetch = async input => {
  throw new Error('Unexpected network request to ' + String(input instanceof Request ? input.url : input));
};
