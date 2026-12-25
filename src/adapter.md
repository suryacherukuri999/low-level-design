title: Adapter: a plug for the wrong socket
sum: How to use a class whose methods do not fit yours, without changing it and without changing your own code.
words: adapter pattern wrapper legacy third party library incompatible interface translate object adapter class adapter unit conversion payment
code: adapter arrays
---
You have a class that works, but it does not **fit**: other method names, other units, other types. You cannot change it, because it comes from a library or because others use it. An **adapter** is a small class in between. On one side it has the plug you need, on the other side it knows the old thing.

> ex: The travel plug|Your charger has a German plug, the wall in London has three rectangular holes. You do not cut your cable and you do not open the wall. You buy a small piece that fits on both sides.

## The problem
A heating program wants to know the temperature. It has an interface for this, in degrees Celsius. The new sensor from the shop comes with its own class. It speaks Fahrenheit, and it gives **tenths** as whole numbers: 716 means 71.6 °F.

::uml Two sides that do not fit
Heating@0,0 | + decide(): String
interface CelsiusSource@1.4,0 | + celsius(): double
ShopSensor:bad@2.9,0 | + readTenthsF(): int
Heating --> CelsiusSource
::

Wrong ways out:

- Change `ShopSensor`: not possible, it is a finished library.
- Calculate in `Heating`: then the heating knows Fahrenheit and tenths. With the next sensor it knows a third thing.

## The adapter
::uml The adapter signs our promise and holds their object
Heating@0,0 | + decide(): String
interface CelsiusSource@1.3,0 | + celsius(): double
SensorAdapter:new@1.3,1 | - sensor: ShopSensor | + celsius(): double
ShopSensor:dim@2.7,1 | + readTenthsF(): int
Heating --> CelsiusSource
SensorAdapter ..|> CelsiusSource
SensorAdapter o--> ShopSensor: asks
::

```java
interface CelsiusSource { double celsius(); }

final class ShopSensor {                                  // from the library, not ours
    int readTenthsF() { return 635; }                     // 63.5 degrees Fahrenheit
}

class SensorAdapter implements CelsiusSource {
    private final ShopSensor sensor;
    SensorAdapter(ShopSensor sensor) { this.sensor = sensor; }

    @Override public double celsius() {
        double fahrenheit = sensor.readTenthsF() / 10.0;
        return (fahrenheit - 32) * 5 / 9;
    }
}

class Heating {
    private final CelsiusSource source;
    Heating(CelsiusSource source) { this.source = source; }
    String decide() {
        double c = source.celsius();
        return (c < 20 ? "heat" : "wait") + " at " + Math.round(c * 10) / 10.0 + " C";
    }
}

System.out.println(new Heating(new SensorAdapter(new ShopSensor())).decide());
System.out.println(new Heating(() -> 21.0).decide());      // a test needs no sensor
```
```python
from abc import ABC, abstractmethod

class CelsiusSource(ABC):
    @abstractmethod
    def celsius(self) -> float: ...

class ShopSensor:  # from the library, not ours
    def read_tenths_f(self) -> int:
        return 635  # 63.5 degrees Fahrenheit

class SensorAdapter(CelsiusSource):
    def __init__(self, sensor: ShopSensor) -> None:
        self._sensor = sensor

    def celsius(self) -> float:
        fahrenheit = self._sensor.read_tenths_f() / 10
        return (fahrenheit - 32) * 5 / 9

class Heating:
    def __init__(self, source: CelsiusSource) -> None:
        self._source = source

    def decide(self) -> str:
        c = self._source.celsius()
        return f"{'heat' if c < 20 else 'wait'} at {round(c, 1)} C"

class FixedSource(CelsiusSource):  # a test needs no sensor
    def __init__(self, value: float) -> None:
        self._value = value

    def celsius(self) -> float:
        return self._value

print(Heating(SensorAdapter(ShopSensor())).decide())
print(Heating(FixedSource(21.0)).decide())
```
```text
heat at 17.5 C
wait at 21.0 C
```

::useq One question goes in, another one comes out
You:actor | h: Heating | a: SensorAdapter | s: ShopSensor
0>1: decide()
1>2: celsius()
2>3: readTenthsF()
3-->2: 635
2>2: 63.5 °F is 17.5 °C
2-->1: 17.5
1-->0: "heat at 17.5 C"
::

`Heating` was not opened. `ShopSensor` was not opened. All the strange knowledge about Fahrenheit and tenths lives in **one** small class.

## What an adapter may translate
::stack Four kinds of "does not fit"
cols: Difference | Theirs | Ours
{eth} Name | `readTenthsF()` | `celsius()`
{warm} Unit | Tenths of Fahrenheit | Degrees Celsius
{good} Type | `"2027-06-30"` as text | `LocalDate`
{tcp} Errors | Returns -1 when something is wrong | Throws an exception, or an empty answer
::

The last line is easy to forget. If the library says "-999" when the cable is loose, the adapter must turn that into **your** kind of error. Otherwise the heating believes it is -999 degrees.

::flow What goes into the adapter comes out clean
-999:hl@0,0 | 635:s@0,1
SensorAdapter:s@1.3,0.5
SensorBroken error:ok@2.8,0 | 17.5:ok@2.8,1
-999 > SensorAdapter
635 > SensorAdapter
SensorAdapter > SensorBroken error
SensorAdapter > 17.5
::

## Many strange things, one plug
The real strength appears when a second and a third library arrive. Every one gets its own adapter, and your program still sees one plug.

::uml Two makers, two adapters, one interface
Checkout@0,0.5
interface PayService:ok@1.1,0.5 | + pay(cents): boolean
RedPayAdapter:new@2.3,0 | BluePayAdapter:new@2.3,1
RedPayLib:dim@3.6,0 | + chargeEuro(text) | BluePayLib:dim@3.6,1 | + send(xml)
Checkout --> PayService
RedPayAdapter ..|> PayService
BluePayAdapter ..|> PayService
RedPayAdapter --> RedPayLib
BluePayAdapter --> BluePayLib
::

This is a place where adapters appear in design questions: payment providers, SMS providers, map services. "Our code knows `PayService`. Each provider gets an adapter."

## Adapters in the libraries you use
In Java, a character reader and a byte stream do not fit. `InputStreamReader` is the adapter: it takes a stream of bytes and offers characters. In the same way a list can be seen through an array:

```java
import java.io.*;
import java.nio.charset.*;
import java.util.*;

InputStream bytes = new ByteArrayInputStream("Grüße".getBytes(StandardCharsets.UTF_8));
Reader letters = new InputStreamReader(bytes, StandardCharsets.UTF_8);   // an adapter
System.out.println((char) letters.read() + " " + (char) letters.read());

String[] names = {"Anna", "Ben"};
List<String> view = Arrays.asList(names);                 // an array that looks like a list
view.set(1, "Cara");
System.out.println(names[1]);
```
```python
import io

data = io.BytesIO("Grüße".encode("utf-8"))
letters = io.TextIOWrapper(data, encoding="utf-8")  # an adapter: bytes in, letters out
print(letters.read(1), letters.read(1))

class ListView:  # a list that offers other method names
    def __init__(self, items: list[str]) -> None:
        self._items = items

    def set(self, index: int, value: str) -> None:
        self._items[index] = value

names = ["Anna", "Ben"]
ListView(names).set(1, "Cara")
print(names[1])
```
```text
G r
Cara
```

::cells What the adapter does: bytes come in, letters go out
row Bytes: 47, 72, C3 BC:cool, C3 9F:cool, 65
row Letters: G:ok, r:ok, ü:ok, ß:ok, e:ok
note: some letters need two bytes, and only the adapter has to know that
::

## Two ways to build one
The version above **holds** the strange object (object adapter). There is also a version that **inherits** from it (class adapter). Prefer holding: it also works if the strange class is `final`, it works for its children, and you can swap the object in a test. See [Composition over inheritance](composition-over-inheritance.html).

## When not to
If both classes are your own and you may change them, simply rename the method. An adapter between two of your own classes hides a mess instead of cleaning it.

> warn: Thin is good|An adapter translates. It has no rules of its own. If you find "if the customer is a member" in it, the code is in the wrong place.

> tip: In the interview|"The payment company has its own library, so I put my own interface in front and write one adapter for each provider. My classes never see their types." This also shows [dependency inversion](dip.html).

## The official words
| They say | It means |
| **Wrapper** | Another name for an adapter: it lies around the strange object |
| **Target, adaptee** | The interface you want, and the strange class behind it |
| **Legacy code** | Old code that works and that nobody wants to change |
| **Third-party library** | Code from another company |
| **Incompatible interface** | The methods do not fit: other names, units or types |

!! An adapter has the plug we want in front and the strange thing behind.
!! It translates names, units, types and also errors.
!! It changes neither our code nor theirs, and it contains no business rules.

?? Which problem does an adapter solve?
A useful class has methods that do not fit the interface we need, and we cannot change it.
?? What does the adapter in the example translate?
The method name, tenths of a degree and Fahrenheit to Celsius.
?? Why should the heating not calculate with Fahrenheit itself?
Then it would know details of one sensor, and it would have to be opened for every new sensor.
?? What should an adapter do with the special value -999?
Turn it into our own kind of error, so that nobody takes it for a temperature.
?? When is an adapter the wrong tool?
When both classes are ours. Then we can simply change one of them.
