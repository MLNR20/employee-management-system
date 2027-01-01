import { Entity, baseProps } from "../Entity";

/** One row of the tax table: annual earnings above `annualFrom` are taxed at `percent`. */
export class TaxBracket extends Entity {
  constructor({ annualFrom, percent, ...entity } = {}) {
    super(entity);
    this.annualFrom = annualFrom;
    this.percent = percent;
  }

  static fromApi(raw = {}) {
    return new TaxBracket({ ...baseProps(raw), annualFrom: raw.annualFrom, percent: raw.percent });
  }
}
