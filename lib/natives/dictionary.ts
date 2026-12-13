import { Multiname } from '../abc/lazy/Multiname';
import { ASObject } from '../nat/ASObject';
import { addPrototypeFunctionAlias } from '../nat/addPrototypeFunctionAlias';
import { assert } from '@awayjs/graphics';
import { release } from '@awayfl/swf-loader';
import { Bytecode } from '../abc/ops';
import { Settings } from '../Settings';

const USE_WEAK = ('WeakRef' in self) && Settings.USE_WEAK_REF;

/*
 * Copyright 2014 Mozilla Foundation
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * TODO: We need a more robust Dictionary implementation that doesn't only give you back
 * string keys when enumerating.
 */
export class Dictionary extends ASObject {
	static classInitializer: any = function() {
		const proto: any = this.dPrototype;
		const asProto: any = Dictionary.prototype;
		addPrototypeFunctionAlias(proto, '$BgtoJSON', asProto.toJSON);
	}

	// double-underscore fields avoid colliding with AS3 string keys
	private __map: WeakMap<any, any> = new WeakMap();
	private __refs: WeakMap<any, WeakRef<any>>;
	private __keys: Set<any> = new Set();
	private __weakKeys: boolean;

	constructor(weakKeys: boolean = false) {
		super();

		if ((this.__weakKeys = !!weakKeys && USE_WEAK))
			this.__refs = new WeakMap();
	}

	static makePrimitiveKey(key: any) {
		if (typeof key === 'string' || typeof key === 'number')
			return key;

		release || assert(typeof key === 'object' || typeof key === 'function', typeof key);
		return undefined;
	}

	toJSON() {
		return 'Dictionary';
	}

	// dPrototype and primitive keys behave like ASObject
	public axGetProperty(mn: Multiname): any {
		if (<any> this === this.axClass.dPrototype || Dictionary.makePrimitiveKey(mn.name) !== undefined) {
			return super.axGetProperty(mn);
		}
		return this.__map.get(Object(mn.name));
	}

	public axSetProperty(mn: Multiname, value: any, bc: Bytecode) {
		if (<any> this === this.axClass.dPrototype || Dictionary.makePrimitiveKey(mn.name) !== undefined) {
			super.axSetProperty(mn, value, bc);
			return;
		}

		const okey = Object(mn.name);

		if (!this.__map.has(okey)) {
			if (this.__weakKeys) {
				const wkey = new self.WeakRef(okey);
				this.__refs.set(okey, wkey);
				this.__keys.add(wkey);
			} else {
				this.__keys.add(okey);
			}
		}

		this.__map.set(okey, value);
	}

	// TODO: Not implemented yet.
	// public axCallProperty(mn: Multiname, args: any []) {
	//   release || release || notImplemented("axCallProperty");
	// }

	public axHasPropertyInternal(mn: Multiname) {
		if (<any> this === this.axClass.dPrototype || Dictionary.makePrimitiveKey(mn.name) !== undefined) {
			return super.axHasPropertyInternal(mn);
		}
		return this.__map.has(Object(mn.name));
	}

	public axDeleteProperty(mn: Multiname) {
		if (<any> this === this.axClass.dPrototype || Dictionary.makePrimitiveKey(mn.name) !== undefined) {
			return super.axDeleteProperty(mn);
		}

		const okey = Object(mn.name);

		if (!this.__map.has(okey))
			return false;

		this.__map.delete(okey);

		if (this.__weakKeys) {
			this.__keys.delete(this.__refs.get(okey));
			this.__refs.delete(okey);
		} else {
			this.__keys.delete(okey);
		}

		return true;
	}

	public axGetPublicProperty(nm: any): any {
		if (<any> this === this.axClass.dPrototype || Dictionary.makePrimitiveKey(nm) !== undefined) {
			return super.axGetPublicProperty(nm);
		}
		return this.__map.get(Object(nm));
	}

	public axGetEnumerableKeys(): any [] {
		if (<any> this === this.axClass.dPrototype) {
			return super.axGetEnumerableKeys();
		}
		const enumerableKeys = super.axGetEnumerableKeys();

		this.__keys.forEach((value) => {
			const k = this.__weakKeys ? value.deref() : value;
			if (k) {
				enumerableKeys.push(k);
			} else {
				this.__keys.delete(value);
			}
		});

		return enumerableKeys;
	}
}
