// Something that is not allowed or not possible, with a text for the person who asked.
export class Refused extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
