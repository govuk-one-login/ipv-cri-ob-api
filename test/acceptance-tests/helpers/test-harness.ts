export const getTestHarnessExecuteUrl = (): string => {
  const url = process.env['TEST_HARNESS_URL']
  if (!url) throw new Error('TEST_HARNESS_URL is not set')
  return url
}
